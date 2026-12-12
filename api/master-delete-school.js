const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const { verifyIdToken } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    await verifyIdToken(req, ["master"]);

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const schoolId = String(body.schoolId || "").trim();

    if (!/^\d{4}$/.test(schoolId)) {
      return res.status(400).json({ error: "Invalid School ID (must be 4 digits)." });
    }

    const { db } = getFirebaseAdmin();
    const schoolRef = db.collection("schools").doc(schoolId);
    const snap = await schoolRef.get();

    if (!snap.exists) {
      return res.status(404).json({ error: "School not found." });
    }

    await schoolRef.collection("private").doc("credentials").delete().catch(() => {});
    await schoolRef.delete();
    await db.collection("loginAttempts").doc(`admin_${schoolId}`).delete().catch(() => {});

    return res.status(200).json({
      success: true,
      deletedSchoolId: schoolId
    });
  } catch (error) {
    console.error("Master delete school error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Failed to delete school." });
  }
};
