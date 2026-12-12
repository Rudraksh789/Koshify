const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const { checkRateLimit, recordFailedAttempt, clearRateLimit } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const password = String(body.password || "").trim();

    const clientIp = (req.headers["x-forwarded-for"] || (req.socket && req.socket.remoteAddress) || "master")
      .toString()
      .split(",")[0]
      .trim();
    const rateLimitKey = `master_${clientIp}`;

    const rateStatus = await checkRateLimit(rateLimitKey);
    if (rateStatus.isLocked) {
      return res.status(429).json({
        error: `Too many failed attempts. Master console locked. Please try again in ${rateStatus.remainingMinutes} minute(s).`
      });
    }

    const masterSecret = process.env.MASTER_PASSWORD;
    if (!masterSecret) {
      return res.status(500).json({ error: "MASTER_PASSWORD environment variable is not configured on Vercel." });
    }

    if (password !== masterSecret) {
      const failStatus = await recordFailedAttempt(rateLimitKey);
      if (failStatus.isLocked) {
        return res.status(429).json({ error: "Too many failed attempts. Master console locked for 15 minutes." });
      }
      return res.status(401).json({ error: "Access Denied: Invalid Master Password." });
    }

    await clearRateLimit(rateLimitKey);

    const { auth } = getFirebaseAdmin();
    const customToken = await auth.createCustomToken("master_superadmin", {
      role: "master"
    });

    return res.status(200).json({
      success: true,
      token: customToken,
      role: "master"
    });
  } catch (error) {
    console.error("Master login error:", error);
    return res.status(500).json({ error: error.message || "Master authentication service error." });
  }
};
