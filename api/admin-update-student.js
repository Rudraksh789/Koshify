const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const { verifyIdToken, createBlankProgress, getTotalSessionsForClass } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const claims = await verifyIdToken(req, ["admin", "master"]);

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const studentId = String(body.studentId || "").trim();
    const studentName = String(body.studentName || body.fullName || "").trim();
    const rawGender = String(body.gender || "").trim().toLowerCase();
    const gender = (rawGender === "boy" || rawGender === "male") ? "boy" : "girl";
    const studentClass = String(body.studentClass || "01").trim().padStart(2, "0");
    const section = String(body.section || "A").trim().toUpperCase();
    const rollNumber = parseInt(body.rollNumber || body.rollNo || "1", 10);
    const parentName = String(body.parentName || "").trim();
    const parentMobile = String(body.parentMobile || "").trim();

    if (!/^\d{9}$/.test(studentId)) {
      return res.status(400).json({ error: "Invalid Student ID (must be 9 digits)." });
    }
    if (!studentName || studentName.length > 100) {
      return res.status(400).json({ error: "Student full name is required (max 100 characters)." });
    }
    if (!/^\d{2}$/.test(studentClass)) {
      return res.status(400).json({ error: "Class must be a 2-digit number (e.g. 01)." });
    }
    if (!section || section.length > 4) {
      return res.status(400).json({ error: "Section must be 1 to 4 characters." });
    }
    if (isNaN(rollNumber) || rollNumber < 1 || rollNumber > 9999) {
      return res.status(400).json({ error: "Roll number must be between 1 and 9999." });
    }
    if (!parentName || parentName.length > 100) {
      return res.status(400).json({ error: "Parent full name is required (max 100 characters)." });
    }
    if (!/^\d{10}$/.test(parentMobile)) {
      return res.status(400).json({ error: "Parent mobile must be exactly 10 digits." });
    }

    const { db } = getFirebaseAdmin();
    const studentRef = db.collection("students").doc(studentId);
    const snap = await studentRef.get();

    if (!snap.exists) {
      return res.status(404).json({ error: "Student record not found." });
    }

    const currentData = snap.data();

    if (claims.role === "admin" && currentData.schoolId !== claims.schoolId) {
      return res.status(403).json({ error: "Access denied. Student does not belong to your school." });
    }

    const updates = {
      fullName: studentName,
      gender,
      studentClass,
      section,
      rollNo: String(rollNumber),
      parentName,
      parentMobile,
      updatedAt: new Date().toISOString()
    };

    const targetTotal = getTotalSessionsForClass(studentClass);
    const existingSessions = (currentData.progress && currentData.progress.sessions) || {};
    if (Object.keys(existingSessions).length < targetTotal) {
      const blank = createBlankProgress(studentClass);
      const mergedSessions = { ...blank.sessions, ...existingSessions };
      if (mergedSessions[60] && mergedSessions[60].completed && mergedSessions[61]) {
        mergedSessions[61].unlocked = true;
      }
      updates.progress = {
        ...blank,
        ...(currentData.progress || {}),
        sessions: mergedSessions
      };
    }

    await studentRef.update(updates);

    return res.status(200).json({
      success: true,
      student: { ...currentData, ...updates }
    });
  } catch (error) {
    console.error("Admin update student error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Failed to update student." });
  }
};
