const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const {
  verifyIdToken,
  verifySecret,
  generate4DigitPin,
  hashSecret,
  createBlankProgress,
  getTotalSessionsForClass,
  checkRateLimit,
  recordFailedAttempt,
  clearRateLimit
} = require("./_lib/auth");

function parseBody(req) {
  return typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
}

async function handleLogin(req, res, body) {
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
}

async function handleCreateStudent(req, res, body) {
  const claims = await verifyIdToken(req, ["admin", "master"]);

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
  const schoolData = schoolSnap.exists ? schoolSnap.data() : {};
  const schoolName = schoolData.schoolName || `School #${schoolId}`;
  const allowedClasses = Array.isArray(schoolData.allowedClasses) && schoolData.allowedClasses.length > 0
    ? schoolData.allowedClasses.map((c) => String(c).trim().padStart(2, "0"))
    : null;

  if (allowedClasses && !allowedClasses.includes(studentClass)) {
    return res.status(403).json({
      error: `Class ${studentClass} is not enabled for ${schoolName}. Please contact Master Admin.`
    });
  }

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
    const existingClassQuery = db
      .collection("students")
      .where("schoolId", "==", schoolId)
      .where("studentClass", "==", studentClass);
    const existingClassSnap = await t.get(existingClassQuery);

    const usedSeqs = new Set();
    let maxSeq = 0;
    existingClassSnap.forEach((doc) => {
      const id = String(doc.id || "");
      const suffix = id.slice(6);
      const seqNum = parseInt(suffix, 10);
      if (Number.isInteger(seqNum) && seqNum > 0) {
        usedSeqs.add(seqNum);
        if (seqNum > maxSeq) maxSeq = seqNum;
      }
    });

    // Find the smallest vacant sequence number (reuses deleted student IDs!)
    let nextSeq = 1;
    while (usedSeqs.has(nextSeq)) nextSeq++;
    const newMax = Math.max(maxSeq, nextSeq);

    t.set(counterRef, { current: newMax }, { merge: true });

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
}

async function handleUpdateStudent(req, res, body) {
  const claims = await verifyIdToken(req, ["admin", "master"]);

  const studentId = String(body.studentId || "").trim();
  const studentName = String(body.studentName || body.fullName || "").trim();
  const rawGender = String(body.gender || "").trim().toLowerCase();
  const gender = (rawGender === "boy" || rawGender === "male") ? "boy" : "girl";
  const studentClass = String(body.studentClass || "01").trim().padStart(2, "0");
  const section = String(body.section || "A").trim().toUpperCase();
  const rollNumber = parseInt(body.rollNumber || body.rollNo || "1", 10);
  const parentName = String(body.parentName || "").trim();
  const parentMobile = String(body.parentMobile || "").trim();

  if (!/^\d{9}$/.test(studentId)) {
    return res.status(400).json({ error: "Invalid Student ID (must be 9 digits)." });
  }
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

  // Enforce school's allowedClasses on edit too
  const targetSchoolId = currentData.schoolId || claims.schoolId;
  if (targetSchoolId) {
    const sSnap = await db.collection("schools").doc(targetSchoolId).get();
    const sData = sSnap.exists ? sSnap.data() : {};
    const allowedClasses = Array.isArray(sData.allowedClasses) && sData.allowedClasses.length > 0
      ? sData.allowedClasses.map((c) => String(c).trim().padStart(2, "0"))
      : null;
    if (allowedClasses && !allowedClasses.includes(studentClass)) {
      return res.status(403).json({
        error: `Class ${studentClass} is not enabled for this school.`
      });
    }
  }

  const updates = {
    fullName: studentName,
    gender,
    studentClass,
    section,
    rollNo: String(rollNumber),
    parentName,
    parentMobile,
    updatedAt: new Date().toISOString()
  };

  const targetTotal = getTotalSessionsForClass(studentClass);
  const existingSessions = (currentData.progress && currentData.progress.sessions) || {};
  if (Object.keys(existingSessions).length < targetTotal) {
    const blank = createBlankProgress(studentClass);
    const mergedSessions = { ...blank.sessions, ...existingSessions };
    if (mergedSessions[60] && mergedSessions[60].completed && mergedSessions[61]) {
      mergedSessions[61].unlocked = true;
    }
    updates.progress = {
      ...blank,
      ...(currentData.progress || {}),
      sessions: mergedSessions
    };
  }

  await studentRef.update(updates);

  return res.status(200).json({
    success: true,
    student: { ...currentData, ...updates }
  });
}

async function handleDeleteStudent(req, res, body) {
  const claims = await verifyIdToken(req, ["admin", "master"]);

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

  // Clean up subcollections so deleted student leaves zero orphan data
  const chatsSnap = await studentRef.collection("koshChats").get().catch(() => null);
  if (chatsSnap && !chatsSnap.empty) {
    const batch = db.batch();
    chatsSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit().catch(() => {});
  }
  await studentRef.collection("private").doc("credentials").delete().catch(() => {});
  await studentRef.delete();
  await db.collection("loginAttempts").doc(`student_${studentId}`).delete().catch(() => {});

  return res.status(200).json({
    success: true,
    deletedStudentId: studentId
  });
}

async function handleResetPin(req, res, body) {
  const claims = await verifyIdToken(req, ["admin", "master"]);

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
  if (newStudentPin) {
    studentDocUpdates.studentPin = newStudentPin;
    studentDocUpdates.studentPinChanged = false;
  }
  if (newParentPin) {
    studentDocUpdates.parentPin = newParentPin;
    studentDocUpdates.parentPinChanged = false;
  }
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
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const body = parseBody(req);
    const action = String(body.action || req.query?.action || "").trim().toLowerCase();

    switch (action) {
      case "login":
        return await handleLogin(req, res, body);
      case "create-student":
        return await handleCreateStudent(req, res, body);
      case "update-student":
        return await handleUpdateStudent(req, res, body);
      case "delete-student":
        return await handleDeleteStudent(req, res, body);
      case "reset-pin":
        return await handleResetPin(req, res, body);
      default:
        return res.status(400).json({ error: `Unknown admin action: ${action || "(missing)"}` });
    }
  } catch (error) {
    console.error("Admin API error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Admin service error." });
  }
};
