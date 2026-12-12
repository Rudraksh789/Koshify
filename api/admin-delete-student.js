const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const { verifyIdToken } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const claims = await verifyIdToken(req, ["admin", "master"]);

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const studentId = String(body.studentId || "").trim();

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

    await studentRef.collection("private").doc("credentials").delete().catch(() => {});
    await studentRef.delete();
    await db.collection("loginAttempts").doc(`student_${studentId}`).delete().catch(() => {});

    return res.status(200).json({
      success: true,
      deletedStudentId: studentId
    });
  } catch (error) {
    console.error("Admin delete student error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Failed to delete student." });
  }
};
