const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const { verifyIdToken } = require("./_lib/auth");

function getTodayKey() {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());
  } catch (_) {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const decoded = await verifyIdToken(req, ["student"]);
    const studentId = String(body.studentId || "").trim();

    if (!studentId || decoded.studentId !== studentId) {
      return res.status(403).json({ error: "Unauthorized student identity." });
    }

    const { db } = getFirebaseAdmin();
    const studentRef = db.collection("students").doc(studentId);
    const snap = await studentRef.get();

    if (!snap.exists) {
      return res.status(404).json({ error: "Student record not found." });
    }

    const currentDoc = snap.data();
    const oldProgress = currentDoc.progress || {};

    if (body.action === "heartbeat") {
      const todayKey = getTodayKey();
      const isNewDay = oldProgress.dateKey !== todayKey;
      let resolvedSeconds = 0;

      if (!isNewDay) {
        const serverSeconds = Number(oldProgress.secondsUsedToday || 0);
        const incomingSeconds = Number(body.secondsUsedToday || 0);
        resolvedSeconds = oldProgress.devModeActive ? incomingSeconds : Math.max(serverSeconds, incomingSeconds);
      }
      resolvedSeconds = Math.min(900, Math.max(0, resolvedSeconds));

      const isOffline = Boolean(body.offline);
      await studentRef.update({
        "progress.secondsUsedToday": resolvedSeconds,
        "progress.dateKey": todayKey,
        "progress.studentOnline": !isOffline,
        "progress.studentHeartbeat": isOffline ? 0 : Date.now(),
        "progress.lastSyncTime": new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })
      });

      return res.status(200).json({
        success: true,
        studentId,
        secondsUsedToday: resolvedSeconds,
        dateKey: todayKey,
        studentOnline: !isOffline
      });
    }

    if (body.action === "save-mid-progress") {
      const sessionId = Number(body.sessionId);
      const inProg = body.inProgress;
      if (!Number.isInteger(sessionId) || sessionId < 1 || sessionId > 100 || !inProg || typeof inProg !== "object") {
        return res.status(400).json({ error: "Invalid mid-session progress payload." });
      }
      const cleanInProg = Object.assign({}, inProg, {
        phase: String(inProg.phase || "story"),
        savedAt: Date.now()
      });
      await studentRef.update({
        [`progress.sessions.${sessionId}.inProgress`]: cleanInProg,
        "progress.lastScreen": {
          tab: String(body.tab || "curriculum"),
          sessionId,
          phase: cleanInProg.phase,
          savedAt: cleanInProg.savedAt
        },
        updatedAt: new Date().toISOString()
      });
      return res.status(200).json({ success: true, sessionId });
    }

    if (body.action === "clear-mid-progress") {
      const sessionId = Number(body.sessionId);
      if (!Number.isInteger(sessionId) || sessionId < 1 || sessionId > 100) {
        return res.status(400).json({ error: "Invalid sessionId." });
      }
      const { FieldValue } = require("firebase-admin").firestore;
      await studentRef.update({
        [`progress.sessions.${sessionId}.inProgress`]: FieldValue.delete(),
        updatedAt: new Date().toISOString()
      });
      return res.status(200).json({ success: true, sessionId });
    }

    if (body.action === "complete_session") {
      const sessionId = Number(body.sessionId);
      const stars = Math.min(3, Math.max(1, Number(body.stars || 1)));
      if (!Number.isInteger(sessionId) || sessionId < 1 || sessionId > 100) {
        return res.status(400).json({ error: "Invalid sessionId." });
      }
      const existingSessions = oldProgress.sessions && typeof oldProgress.sessions === "object"
        ? oldProgress.sessions
        : {};
      const prev = existingSessions[String(sessionId)] || {};
      const bestStars = Math.max(Number(prev.stars || 0), stars);
      // Preserve original completedAt on replay so replays never consume today's new-session slot
      const completedAt = (prev.completed && prev.completedAt)
        ? prev.completedAt
        : (Number(body.completedAt) || Date.now());

      await studentRef.update({
        [`progress.sessions.${sessionId}`]: {
          completed: true,
          stars: bestStars,
          completedAt
        }
      });

      return res.status(200).json({
        success: true,
        sessionId,
        stars: bestStars,
        completedAt
      });
    }

    return res.status(400).json({ error: "Unsupported action." });
  } catch (error) {
    console.error("Student save progress error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Failed to save progress." });
  }
};
