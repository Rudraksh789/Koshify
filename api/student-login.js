const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const { verifySecret, checkRateLimit, recordFailedAttempt, clearRateLimit } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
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
  } catch (error) {
    console.error("Student login error:", error);
    return res.status(500).json({ error: "Authentication service error. Please try again later." });
  }
};
