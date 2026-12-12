const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const { verifySecret, checkRateLimit, recordFailedAttempt, clearRateLimit } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const schoolId = String(body.schoolId || "").trim();
    const password = String(body.password || "").trim();

    if (!/^\d{4}$/.test(schoolId) || !password) {
      return res.status(400).json({ error: "Invalid credentials format. School ID must be exactly 4 digits." });
    }

    const rateLimitKey = `admin_${schoolId}`;
    const rateStatus = await checkRateLimit(rateLimitKey);
    if (rateStatus.isLocked) {
      return res.status(429).json({
        error: `Too many failed attempts. School admin portal locked. Please try again in ${rateStatus.remainingMinutes} minute(s).`
      });
    }

    const { db, auth } = getFirebaseAdmin();
    const schoolDocRef = db.collection("schools").doc(schoolId);
    const credDocRef = schoolDocRef.collection("private").doc("credentials");

    const [schoolSnap, credSnap] = await Promise.all([
      schoolDocRef.get(),
      credDocRef.get()
    ]);

    if (!schoolSnap.exists || !credSnap.exists) {
      const failStatus = await recordFailedAttempt(rateLimitKey);
      if (failStatus.isLocked) {
        return res.status(429).json({ error: "Too many failed attempts. Account locked for 15 minutes." });
      }
      return res.status(401).json({ error: "Invalid School ID or Admin Password." });
    }

    const credData = credSnap.data();
    const isValid = await verifySecret(password, credData.adminPassHash);
    if (!isValid) {
      const failStatus = await recordFailedAttempt(rateLimitKey);
      if (failStatus.isLocked) {
        return res.status(429).json({ error: "Too many failed attempts. Account locked for 15 minutes." });
      }
      return res.status(401).json({ error: "Invalid School ID or Admin Password." });
    }

    await clearRateLimit(rateLimitKey);

    const schoolData = schoolSnap.data();
    const customToken = await auth.createCustomToken(`admin_${schoolId}`, {
      role: "admin",
      schoolId
    });

    return res.status(200).json({
      success: true,
      token: customToken,
      schoolId,
      schoolName: schoolData.schoolName || `School #${schoolId}`
    });
  } catch (error) {
    console.error("Admin login error:", error);
    return res.status(500).json({ error: "Admin authentication service error." });
  }
};
