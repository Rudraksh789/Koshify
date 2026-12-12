const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const { verifyIdToken, generate4DigitPin, hashSecret, createBlankProgress } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const claims = await verifyIdToken(req, ["admin", "master"]);

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const studentName = String(body.studentName || body.fullName || "").trim();
    const rawGender = String(body.gender || "").trim().toLowerCase();
    const gender = (rawGender === "boy" || rawGender === "male") ? "boy" : "girl";
    const studentClass = String(body.studentClass || "01").trim().padStart(2, "0");
    const section = String(body.section || "A").trim().toUpperCase();
    const rollNumber = parseInt(body.rollNumber || body.rollNo || "1", 10);
    const parentName = String(body.parentName || "").trim();
    const parentMobile = String(body.parentMobile || "").trim();

    const schoolId = claims.role === "admin"
      ? claims.schoolId
      : String(body.schoolId || "0001").trim();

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
    if (!/^\d{4}$/.test(schoolId)) {
      return res.status(400).json({ error: "School ID must be exactly 4 digits." });
    }

    const { db } = getFirebaseAdmin();
    const schoolSnap = await db.collection("schools").doc(schoolId).get();
    const schoolName = schoolSnap.exists ? (schoolSnap.data().schoolName || `School #${schoolId}`) : `School #${schoolId}`;

    const studentPin = generate4DigitPin();
    const parentPin = generate4DigitPin();

    const [studentPinHash, parentPinHash] = await Promise.all([
      hashSecret(studentPin),
      hashSecret(parentPin)
    ]);

    let createdStudentId = "";
    let studentRecord = null;

    await db.runTransaction(async (t) => {
      const counterRef = db.collection("counters").doc(`${schoolId}_${studentClass}`);
      const counterSnap = await t.get(counterRef);

      let nextSeq = 1;
      if (counterSnap.exists && counterSnap.data().current) {
        nextSeq = counterSnap.data().current + 1;
      }

      t.set(counterRef, { current: nextSeq }, { merge: true });

      const seqStr = String(nextSeq).padStart(3, "0");
      createdStudentId = `${schoolId}${studentClass}${seqStr}`;

      const studentDocRef = db.collection("students").doc(createdStudentId);
      const credDocRef = studentDocRef.collection("private").doc("credentials");

      studentRecord = {
        studentId: createdStudentId,
        schoolId,
        schoolName,
        fullName: studentName,
        gender,
        studentClass,
        section,
        rollNo: String(rollNumber),
        parentName,
        parentMobile,
        studentPin,
        parentPin,
        createdAt: new Date().toLocaleDateString(),
        progress: createBlankProgress(studentClass)
      };

      t.set(studentDocRef, studentRecord);
      t.set(credDocRef, {
        studentPinHash,
        parentPinHash,
        updatedAt: new Date().toISOString()
      });
    });

    return res.status(200).json({
      success: true,
      studentId: createdStudentId,
      studentPin,
      parentPin,
      student: studentRecord
    });
  } catch (error) {
    console.error("Admin create student error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Failed to create student." });
  }
};
