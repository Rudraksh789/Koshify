const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const {
  verifyIdToken,
  hashSecret,
  verifySecret,
  checkRateLimit,
  recordFailedAttempt,
  clearRateLimit
} = require("./_lib/auth");

function parseBody(req) {
  return typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
}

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

async function handleLogin(req, res, body) {
  const studentId = String(body.studentId || "").trim();
  const pin = String(body.pin || "").trim();
  const role = String(body.role || "").trim().toLowerCase();

  if (!/^\d{9}$/.test(studentId) || !/^\d{4}$/.test(pin) || !["student", "parent"].includes(role)) {
    return res.status(400).json({ error: "Invalid credentials format. Student ID must be 9 digits and PIN 4 digits." });
  }

  const rateLimitKey = `student_${studentId}`;
  const rateStatus = await checkRateLimit(rateLimitKey);
  if (rateStatus.isLocked) {
    return res.status(429).json({
      error: `Too many failed attempts. Account locked. Please try again in ${rateStatus.remainingMinutes} minute(s).`
    });
  }

  const { db, auth } = getFirebaseAdmin();
  const studentDocRef = db.collection("students").doc(studentId);
  const credDocRef = studentDocRef.collection("private").doc("credentials");

  const [studentSnap, credSnap] = await Promise.all([
    studentDocRef.get(),
    credDocRef.get()
  ]);

  if (!studentSnap.exists) {
    const failStatus = await recordFailedAttempt(rateLimitKey);
    if (failStatus.isLocked) {
      return res.status(429).json({ error: "Too many failed attempts. Account locked for 15 minutes." });
    }
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const studentData = studentSnap.data();
  let isValid = false;

  const plainPin = role === "student" ? studentData.studentPin : studentData.parentPin;
  if (plainPin && String(plainPin).trim() === pin) {
    isValid = true;
  } else if (credSnap.exists) {
    const credData = credSnap.data();
    const hashToCheck = role === "student" ? credData.studentPinHash : credData.parentPinHash;
    if (hashToCheck) {
      isValid = await verifySecret(pin, hashToCheck);
    }
  }

  if (!isValid) {
    const failStatus = await recordFailedAttempt(rateLimitKey);
    if (failStatus.isLocked) {
      return res.status(429).json({ error: "Too many failed attempts. Account locked for 15 minutes." });
    }
    return res.status(401).json({ error: "Invalid credentials" });
  }

  await clearRateLimit(rateLimitKey);

  const schoolId = studentData.schoolId || studentId.slice(0, 4);
  const customToken = await auth.createCustomToken(`${role}_${studentId}`, {
    role,
    studentId,
    schoolId
  });

  return res.status(200).json({
    success: true,
    token: customToken,
    role,
    studentId,
    schoolId
  });
}

async function handleSaveProgress(req, res, body) {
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
  const subAction = String(body.subAction || body.progressAction || body.action || "").trim();

  if (subAction === "heartbeat") {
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

  if (subAction === "save-mid-progress") {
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

  if (subAction === "clear-mid-progress") {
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

  if (subAction === "complete_session") {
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
    const completedAt = (prev.completed && prev.completedAt)
      ? prev.completedAt
      : (Number(body.completedAt) || Date.now());

    const updatePayload = {
      [`progress.sessions.${sessionId}`]: {
        completed: true,
        stars: bestStars,
        completedAt
      }
    };
    if (body.courseCompleteCelebrated === true) {
      updatePayload["progress.courseCompleteCelebrated"] = true;
    }
    await studentRef.update(updatePayload);

    return res.status(200).json({
      success: true,
      sessionId,
      stars: bestStars,
      completedAt
    });
  }

  return res.status(400).json({ error: "Unsupported action." });
}

async function handleDevUpdateProgressGet(req, res) {
  await verifyIdToken(req, ["master"]);
  const { db } = getFirebaseAdmin();
  const mode = String(req.query?.mode || req.query?.subAction || "list").trim().toLowerCase();

  if (mode === "get") {
    const studentId = String(req.query.studentId || "").trim();
    if (!/^\d{9}$/.test(studentId)) {
      return res.status(400).json({ error: "Invalid Student ID (must be 9 digits)." });
    }
    const snap = await db.collection("students").doc(studentId).get();
    if (!snap.exists) {
      return res.status(404).json({ error: "Student not found." });
    }
    return res.status(200).json({ success: true, student: snap.data() });
  }

  const snap = await db.collection("students").get();
  const students = [];
  snap.forEach((doc) => {
    const data = doc.data();
    students.push({
      studentId: data.studentId,
      fullName: data.fullName || data.studentName || "Student",
      studentClass: data.studentClass || "01",
      section: data.section || "A",
      schoolId: data.schoolId || "0001",
      progress: data.progress || null
    });
  });

  students.sort((a, b) => String(a.studentId).localeCompare(String(b.studentId)));
  return res.status(200).json({ success: true, count: students.length, students });
}

async function handleDevUpdateProgressPost(req, res, body) {
  await verifyIdToken(req, ["master"]);

  const studentId = String(body.studentId || "").trim();
  const progress = body.progress;

  if (!/^\d{9}$/.test(studentId)) {
    return res.status(400).json({ error: "Invalid Student ID (must be 9 digits)." });
  }
  if (!progress || typeof progress !== "object") {
    return res.status(400).json({ error: "Progress object is required." });
  }

  progress.devModeActive = true;
  if (progress.sessionsResetAt) {
    progress.courseCompleteCelebrated = false;
  }

  const { db } = getFirebaseAdmin();
  const studentRef = db.collection("students").doc(studentId);
  const snap = await studentRef.get();

  if (!snap.exists) {
    return res.status(404).json({ error: "Student not found in database." });
  }

  await studentRef.update({
    progress,
    updatedAt: new Date().toISOString()
  });

  return res.status(200).json({ success: true, studentId, progress });
}

async function handleGetKoshChats(req, res, body) {
  const claims = await verifyIdToken(req, ["parent", "student", "master", "admin"]);
  const studentId = String(body?.studentId || claims.studentId || "").trim();

  if (!/^\d{9}$/.test(studentId)) {
    return res.status(400).json({ error: "Invalid Student ID (must be 9 digits)." });
  }
  if ((claims.role === "parent" || claims.role === "student") && claims.studentId !== studentId) {
    return res.status(403).json({ error: "Access denied." });
  }

  const { db } = getFirebaseAdmin();
  const colRef = db.collection("students").doc(studentId).collection("koshChats");
  const snap = await colRef.limit(40).get();

  const serializeTs = (ts) => {
    if (!ts) return 0;
    if (typeof ts.toMillis === "function") return ts.toMillis();
    if (typeof ts === "number") return ts;
    const p = Date.parse(ts);
    return Number.isFinite(p) ? p : 0;
  };

  const chats = snap.docs.map((doc) => {
    const d = doc.data() || {};
    return {
      id: doc.id,
      title: d.title || "",
      createdAt: serializeTs(d.createdAt),
      updatedAt: serializeTs(d.updatedAt),
      messages: Array.isArray(d.messages)
        ? d.messages.map((m) => ({
            role: m?.role || "assistant",
            text: m?.text || "",
            imageDataUrl: m?.imageDataUrl || "",
            visual: m?.visual || null,
            timestamp: serializeTs(m?.timestamp)
          }))
        : []
    };
  });

  chats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return res.status(200).json({ success: true, chats });
}

async function handleSaveKoshChat(req, res, body) {
  const claims = await verifyIdToken(req, ["student"]);
  const studentId = String(body?.studentId || claims.studentId || "").trim();
  const chat = body?.chat;

  if (!/^\d{9}$/.test(studentId) || claims.studentId !== studentId) {
    return res.status(403).json({ error: "Access denied." });
  }
  if (!chat || typeof chat !== "object" || !chat.id) {
    return res.status(400).json({ error: "Valid chat object with id is required." });
  }

  const chatId = String(chat.id).trim().slice(0, 120);
  if (!chatId) return res.status(400).json({ error: "Invalid chat id." });

  const nowMs = Date.now();
  const messages = Array.isArray(chat.messages)
    ? chat.messages.slice(-100).map((m) => ({
        role: m?.role === "user" ? "user" : "assistant",
        text: String(m?.text || "").slice(0, 4000),
        ...(m?.imageDataUrl && String(m.imageDataUrl).startsWith("data:image/")
          ? { imageDataUrl: String(m.imageDataUrl) }
          : {}),
        visual: m?.visual || null,
        timestamp: Number(m?.timestamp || nowMs)
      }))
    : [];

  const record = {
    id: chatId,
    title: String(chat.title || "Untitled").slice(0, 100),
    createdAt: Number(chat.createdAt || nowMs),
    updatedAt: Number(chat.updatedAt || nowMs),
    messages
  };

  const { db } = getFirebaseAdmin();
  await db.collection("students").doc(studentId).collection("koshChats").doc(chatId).set(record, { merge: true });
  return res.status(200).json({ success: true, chatId });
}

async function handleDeleteKoshChat(req, res, body) {
  const claims = await verifyIdToken(req, ["student"]);
  const studentId = String(body?.studentId || claims.studentId || "").trim();
  const chatId = String(body?.chatId || "").trim();

  if (!/^\d{9}$/.test(studentId) || claims.studentId !== studentId) {
    return res.status(403).json({ error: "Access denied." });
  }
  if (!chatId) return res.status(400).json({ error: "chatId is required." });

  const { db } = getFirebaseAdmin();
  await db.collection("students").doc(studentId).collection("koshChats").doc(chatId).delete();
  return res.status(200).json({ success: true, deletedChatId: chatId });
}

async function handleDeleteAllKoshChats(req, res, body) {
  const claims = await verifyIdToken(req, ["student"]);
  const studentId = String(body?.studentId || claims.studentId || "").trim();

  if (!/^\d{9}$/.test(studentId) || claims.studentId !== studentId) {
    return res.status(403).json({ error: "Access denied." });
  }

  const { db } = getFirebaseAdmin();
  const colRef = db.collection("students").doc(studentId).collection("koshChats");
  const snap = await colRef.limit(50).get();
  if (!snap.empty) {
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return res.status(200).json({ success: true, deletedCount: snap.size });
}

async function handleChangePin(req, res, body) {
  const decoded = await verifyIdToken(req, ["parent"]);
  const studentId = String(body.studentId || decoded.studentId || "").trim();
  const target = String(body.target || "").trim().toLowerCase();
  const oldPin = String(body.oldPin || "").trim();
  const newPin = String(body.newPin || "").trim();
  const confirmPin = String(body.confirmPin || "").trim();

  if (!/^\d{9}$/.test(studentId) || decoded.studentId !== studentId) {
    return res.status(403).json({ error: "Access denied. You can only change PINs for your linked account." });
  }
  if (target !== "student" && target !== "parent") {
    return res.status(400).json({ error: "Invalid PIN target." });
  }
  if (!/^\d{4}$/.test(oldPin)) {
    return res.status(400).json({ error: "Please enter the valid 4-digit old PIN." });
  }
  if (!/^\d{4}$/.test(newPin)) {
    return res.status(400).json({ error: "New PIN must be exactly 4 digits." });
  }
  if (newPin !== confirmPin) {
    return res.status(400).json({ error: "New PIN and Confirm PIN do not match." });
  }
  if (newPin === oldPin) {
    return res.status(400).json({ error: "New PIN must be different from the old PIN." });
  }

  const { db } = getFirebaseAdmin();
  const { FieldValue } = require("firebase-admin").firestore;
  const studentRef = db.collection("students").doc(studentId);
  const credRef = studentRef.collection("private").doc("credentials");

  const [studentSnap, credSnap] = await Promise.all([
    studentRef.get(),
    credRef.get()
  ]);

  if (!studentSnap.exists) {
    return res.status(404).json({ error: "Student record not found." });
  }

  const studentData = studentSnap.data() || {};
  const credData = credSnap.exists ? (credSnap.data() || {}) : {};

  // Verify old PIN against plaintext (if still un-changed) or stored hash
  const plainPin = target === "student" ? studentData.studentPin : studentData.parentPin;
  const storedHash = target === "student" ? credData.studentPinHash : credData.parentPinHash;

  let isOldValid = false;
  if (plainPin && String(plainPin).trim() === oldPin) {
    isOldValid = true;
  } else if (storedHash) {
    isOldValid = await verifySecret(oldPin, storedHash);
  }

  if (!isOldValid) {
    const label = target === "student" ? "Student" : "Parent";
    return res.status(401).json({ error: `Current ${label} PIN is incorrect.` });
  }

  const newPinHash = await hashSecret(newPin);
  const nowIso = new Date().toISOString();

  // Save ONLY the hash in private credentials
  await credRef.set(
    {
      ...credData,
      ...(target === "student" ? { studentPinHash: newPinHash } : { parentPinHash: newPinHash }),
      updatedAt: nowIso
    },
    { merge: true }
  );

  // Remove plaintext PIN from student doc and flag as changed so Admin Portal shows ####
  const docUpdate =
    target === "student"
      ? { studentPin: FieldValue.delete(), studentPinChanged: true, updatedAt: nowIso }
      : { parentPin: FieldValue.delete(), parentPinChanged: true, updatedAt: nowIso };
  await studentRef.update(docUpdate);

  // Clear any stale login lockout for this student ID
  await db.collection("loginAttempts").doc(`student_${studentId}`).delete().catch(() => {});

  return res.status(200).json({
    success: true,
    target,
    studentId,
    message: `${target === "student" ? "Student" : "Parent"} PIN updated successfully.`
  });
}

module.exports = async (req, res) => {
  try {
    if (req.method === "GET") {
      const action = String(req.query?.action || "dev-update-progress").trim().toLowerCase();
      if (action === "dev-update-progress" || action === "list" || action === "get") {
        return await handleDevUpdateProgressGet(req, res);
      }
      return res.status(400).json({ error: `Unknown GET action: ${action}` });
    }

    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ error: "Method Not Allowed" });
    }

    const body = parseBody(req);
    const action = String(body.action || req.query?.action || "").trim().toLowerCase();

    switch (action) {
      case "login":
        return await handleLogin(req, res, body);
      case "change-pin":
        return await handleChangePin(req, res, body);
      case "get-kosh-chats":
        return await handleGetKoshChats(req, res, body);
      case "save-kosh-chat":
        return await handleSaveKoshChat(req, res, body);
      case "delete-kosh-chat":
        return await handleDeleteKoshChat(req, res, body);
      case "delete-all-kosh-chats":
        return await handleDeleteAllKoshChats(req, res, body);
      case "save-progress":
      case "heartbeat":
      case "save-mid-progress":
      case "clear-mid-progress":
      case "complete_session":
        return await handleSaveProgress(req, res, body);
      case "dev-update-progress":
        return await handleDevUpdateProgressPost(req, res, body);
      default:
        return res.status(400).json({ error: `Unknown student action: ${action || "(missing)"}` });
    }
  } catch (error) {
    console.error("Student API error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Student service error." });
  }
};
