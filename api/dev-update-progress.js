const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const { verifyIdToken } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method === "GET") {
    try {
      await verifyIdToken(req, ["master"]);
      const { db } = getFirebaseAdmin();
      const action = req.query.action || "list";

      if (action === "get") {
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
    } catch (error) {
      console.error("Dev list/get students error:", error);
      const status = error.status || 500;
      return res.status(status).json({ error: error.message || "Failed to retrieve students." });
    }
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    await verifyIdToken(req, ["master"]);

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const studentId = String(body.studentId || "").trim();
    const progress = body.progress;

    if (!/^\d{9}$/.test(studentId)) {
      return res.status(400).json({ error: "Invalid Student ID (must be 9 digits)." });
    }
    if (!progress || typeof progress !== "object") {
      return res.status(400).json({ error: "Progress object is required." });
    }

    progress.devModeActive = true;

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
  } catch (error) {
    console.error("Dev update progress error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Failed to update progress." });
  }
};
