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
    const schoolName = String(body.schoolName || "").trim();
    const password = String(body.password || body.adminPass || "").trim();

    if (!/^\d{4}$/.test(schoolId)) {
      return res.status(400).json({ error: "School ID must be exactly 4 digits (e.g. 0002)." });
    }
    if (!schoolName || schoolName.length > 150) {
      return res.status(400).json({ error: "School / Institution name is required (max 150 characters)." });
    }
    if (!password || password.length < 4) {
      return res.status(400).json({ error: "Admin password must be at least 4 characters." });
    }

    const { db } = getFirebaseAdmin();
    const schoolDocRef = db.collection("schools").doc(schoolId);
    const existingSnap = await schoolDocRef.get();

    if (existingSnap.exists) {
      return res.status(400).json({ error: `School ID ${schoolId} is already registered.` });
    }

    const adminPassHash = await hashSecret(password);
    const createdAt = new Date().toLocaleDateString();

    await schoolDocRef.set({
      schoolId,
      schoolName,
      createdAt
    });

    await schoolDocRef.collection("private").doc("credentials").set({
      adminPassHash,
      createdAt: new Date().toISOString()
    });

    return res.status(200).json({
      success: true,
      school: {
        schoolId,
        schoolName,
        createdAt
      }
    });
  } catch (error) {
    console.error("Master create school error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Failed to create school." });
  }
};
