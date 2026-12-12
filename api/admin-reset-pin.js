const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const { verifyIdToken, generate4DigitPin, hashSecret } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const claims = await verifyIdToken(req, ["admin", "master"]);

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const studentId = String(body.studentId || "").trim();
    const target = String(body.target || "both").trim().toLowerCase();

    if (!/^\d{9}$/.test(studentId)) {
      return res.status(400).json({ error: "Invalid Student ID (must be 9 digits)." });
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

    const credRef = studentRef.collection("private").doc("credentials");
    const credSnap = await credRef.get();
    const currentCreds = credSnap.exists ? credSnap.data() : {};

    let newStudentPin = null;
    let newParentPin = null;
    const credUpdates = { updatedAt: new Date().toISOString() };

    if (target === "student" || target === "both") {
      newStudentPin = generate4DigitPin();
      credUpdates.studentPinHash = await hashSecret(newStudentPin);
    }
    if (target === "parent" || target === "both") {
      newParentPin = generate4DigitPin();
      credUpdates.parentPinHash = await hashSecret(newParentPin);
    }

    await credRef.set({ ...currentCreds, ...credUpdates }, { merge: true });

    const studentDocUpdates = {};
    if (newStudentPin) studentDocUpdates.studentPin = newStudentPin;
    if (newParentPin) studentDocUpdates.parentPin = newParentPin;
    if (Object.keys(studentDocUpdates).length > 0) {
      await studentRef.update(studentDocUpdates);
    }

    await db.collection("loginAttempts").doc(`student_${studentId}`).delete().catch(() => {});

    return res.status(200).json({
      success: true,
      studentId,
      studentPin: newStudentPin,
      parentPin: newParentPin
    });
  } catch (error) {
    console.error("Admin reset PIN error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Failed to reset PIN." });
  }
};
