const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const { verifyIdToken, hashSecret } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    await verifyIdToken(req, ["master"]);

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const schoolId = String(body.schoolId || "").trim();
    const newPassword = String(body.newPassword || body.password || "").trim();

    if (!/^\d{4}$/.test(schoolId)) {
      return res.status(400).json({ error: "Invalid School ID (must be 4 digits)." });
    }
    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({ error: "New password must be at least 4 characters." });
    }

    const { db } = getFirebaseAdmin();
    const schoolRef = db.collection("schools").doc(schoolId);
    const snap = await schoolRef.get();

    if (!snap.exists) {
      return res.status(404).json({ error: "School not found." });
    }

    const adminPassHash = await hashSecret(newPassword);

    await schoolRef.collection("private").doc("credentials").set({
      adminPassHash,
      updatedAt: new Date().toISOString()
    }, { merge: true });

    await db.collection("loginAttempts").doc(`admin_${schoolId}`).delete().catch(() => {});

    return res.status(200).json({
      success: true,
      schoolId
    });
  } catch (error) {
    console.error("Master reset school password error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Failed to reset school password." });
  }
};
