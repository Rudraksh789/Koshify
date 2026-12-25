const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");
const {
  verifyIdToken,
  hashSecret,
  checkRateLimit,
  recordFailedAttempt,
  clearRateLimit
} = require("./_lib/auth");

function parseBody(req) {
  return typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
}

async function handleLogin(req, res, body) {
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
}

const ALL_CLASSES = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));

function normalizeAllowedClasses(raw) {
  if (!Array.isArray(raw)) return ALL_CLASSES;
  const set = new Set(
    raw
      .map((c) => String(c || "").trim().padStart(2, "0"))
      .filter((c) => ALL_CLASSES.includes(c))
  );
  return Array.from(set).sort();
}

async function deleteSubcollectionDocs(collectionRef, batchSize = 100) {
  while (true) {
    const snap = await collectionRef.limit(batchSize).get();
    if (snap.empty) break;
    const batch = collectionRef.firestore.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    if (snap.size < batchSize) break;
  }
}

async function handleCreateSchool(req, res, body) {
  await verifyIdToken(req, ["master"]);

  const schoolId = String(body.schoolId || "").trim();
  const schoolName = String(body.schoolName || "").trim();
  const password = String(body.password || body.adminPass || "").trim();
  const allowedClasses = normalizeAllowedClasses(body.allowedClasses);

  if (!/^\d{4}$/.test(schoolId)) {
    return res.status(400).json({ error: "School ID must be exactly 4 digits (e.g. 0002)." });
  }
  if (!schoolName || schoolName.length > 150) {
    return res.status(400).json({ error: "School / Institution name is required (max 150 characters)." });
  }
  if (!password || password.length < 4) {
    return res.status(400).json({ error: "Admin password must be at least 4 characters." });
  }
  if (allowedClasses.length === 0) {
    return res.status(400).json({ error: "Please select at least one allowed class (1–12)." });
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
    allowedClasses,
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
      allowedClasses,
      createdAt
    }
  });
}

async function handleDeleteSchool(req, res, body) {
  await verifyIdToken(req, ["master"]);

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

  // Cascade-delete ALL students belonging to this school (plus credentials, koshChats & rate limits)
  const studentsSnap = await db.collection("students").where("schoolId", "==", schoolId).get();
  let deletedStudentsCount = 0;

  for (const studentDoc of studentsSnap.docs) {
    const sRef = studentDoc.ref;
    await deleteSubcollectionDocs(sRef.collection("koshChats")).catch(() => {});
    await sRef.collection("private").doc("credentials").delete().catch(() => {});
    await db.collection("loginAttempts").doc(`student_${studentDoc.id}`).delete().catch(() => {});
    await sRef.delete();
    deletedStudentsCount++;
  }

  // Delete all class counters for this school so reusing schoolId starts from xxxxxx001 again
  const counterBatch = db.batch();
  for (const cls of ALL_CLASSES) {
    counterBatch.delete(db.collection("counters").doc(`${schoolId}_${cls}`));
  }
  await counterBatch.commit().catch(() => {});

  await schoolRef.collection("private").doc("credentials").delete().catch(() => {});
  await schoolRef.delete();
  await db.collection("loginAttempts").doc(`admin_${schoolId}`).delete().catch(() => {});

  return res.status(200).json({
    success: true,
    deletedSchoolId: schoolId,
    deletedStudentsCount
  });
}

async function handleResetSchoolPassword(req, res, body) {
  await verifyIdToken(req, ["master"]);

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
}

async function handleUpdateSchool(req, res, body) {
  await verifyIdToken(req, ["master"]);

  const schoolId = String(body.schoolId || "").trim();
  const schoolName = String(body.schoolName || "").trim();
  const allowedClasses = normalizeAllowedClasses(body.allowedClasses);

  if (!/^\d{4}$/.test(schoolId)) {
    return res.status(400).json({ error: "Invalid School ID (must be 4 digits)." });
  }
  if (!schoolName || schoolName.length > 150) {
    return res.status(400).json({ error: "School / Institution name is required (max 150 characters)." });
  }
  if (allowedClasses.length === 0) {
    return res.status(400).json({ error: "Please select at least one allowed class (1–12)." });
  }

  const { db } = getFirebaseAdmin();
  const schoolRef = db.collection("schools").doc(schoolId);
  const snap = await schoolRef.get();

  if (!snap.exists) {
    return res.status(404).json({ error: "School not found." });
  }

  const updatedAt = new Date().toISOString();
  await schoolRef.update({
    schoolName,
    allowedClasses,
    updatedAt
  });

  return res.status(200).json({
    success: true,
    school: {
      ...snap.data(),
      schoolName,
      allowedClasses,
      updatedAt
    }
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
      case "create-school":
        return await handleCreateSchool(req, res, body);
      case "update-school":
        return await handleUpdateSchool(req, res, body);
      case "delete-school":
        return await handleDeleteSchool(req, res, body);
      case "reset-school-password":
        return await handleResetSchoolPassword(req, res, body);
      default:
        return res.status(400).json({ error: `Unknown master action: ${action || "(missing)"}` });
    }
  } catch (error) {
    console.error("Master API error:", error);
    const status = error.status || 500;
    return res.status(status).json({ error: error.message || "Master authentication service error." });
  }
};
