const crypto = require("crypto");
const { getFirebaseAdmin } = require("./firebaseAdmin");

const RATE_LIMIT_MAX_ATTEMPTS = 5;
const RATE_LIMIT_LOCKOUT_MS = 15 * 60 * 1000;

function hashSecret(secret) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(String(secret), salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`${salt}:${derivedKey.toString("hex")}`);
    });
  });
}

async function verifyIdToken(req, allowedRoles = []) {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    const error = new Error("Missing or invalid Authorization header.");
    error.status = 401;
    throw error;
  }

  const token = authHeader.split(" ")[1].trim();
  const { auth } = getFirebaseAdmin();

  let decoded;
  try {
    decoded = await auth.verifyIdToken(token);
  } catch (err) {
    const error = new Error("Invalid or expired session token.");
    error.status = 401;
    throw error;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(decoded.role)) {
    const error = new Error("Insufficient permissions to perform this action.");
    error.status = 403;
    throw error;
  }

  return decoded;
}

async function checkRateLimit(identifier) {
  const { db } = getFirebaseAdmin();
  const cleanId = String(identifier).replace(/[^a-zA-Z0-9_-]/g, "_");
  const docRef = db.collection("loginAttempts").doc(cleanId);
  const snap = await docRef.get();

  if (!snap.exists) return { isLocked: false };

  const data = snap.data();
  const now = Date.now();

  if (data.lockedUntil) {
    const lockedUntilMs = data.lockedUntil.toMillis ? data.lockedUntil.toMillis() : new Date(data.lockedUntil).getTime();
    if (now < lockedUntilMs) {
      const remainingMinutes = Math.ceil((lockedUntilMs - now) / 60000);
      return { isLocked: true, remainingMinutes };
    }
  }

  if (data.lastAttempt) {
    const lastAttemptMs = data.lastAttempt.toMillis ? data.lastAttempt.toMillis() : new Date(data.lastAttempt).getTime();
    if (now - lastAttemptMs > RATE_LIMIT_LOCKOUT_MS) {
      await docRef.delete().catch(() => {});
      return { isLocked: false };
    }
  }

  return { isLocked: false };
}

async function recordFailedAttempt(identifier) {
  const { db, admin } = getFirebaseAdmin();
  const cleanId = String(identifier).replace(/[^a-zA-Z0-9_-]/g, "_");
  const docRef = db.collection("loginAttempts").doc(cleanId);
  const snap = await docRef.get();

  const now = new Date();
  let count = 1;
  if (snap.exists) {
    count = (snap.data().count || 0) + 1;
  }

  if (count >= RATE_LIMIT_MAX_ATTEMPTS) {
    const lockedUntil = new Date(now.getTime() + RATE_LIMIT_LOCKOUT_MS);
    await docRef.set({
      count,
      lockedUntil: admin.firestore.Timestamp.fromDate(lockedUntil),
      lastAttempt: admin.firestore.Timestamp.fromDate(now),
    });
    return { isLocked: true, remainingMinutes: 15 };
  }

  await docRef.set({
    count,
    lockedUntil: null,
    lastAttempt: admin.firestore.Timestamp.fromDate(now),
  });
  return { isLocked: false, remainingAttempts: RATE_LIMIT_MAX_ATTEMPTS - count };
}

async function clearRateLimit(identifier) {
  const { db } = getFirebaseAdmin();
  const cleanId = String(identifier).replace(/[^a-zA-Z0-9_-]/g, "_");
  await db.collection("loginAttempts").doc(cleanId).delete().catch(() => {});
}

function verifySecret(secret, combinedHash) {
  return new Promise((resolve, reject) => {
    if (!combinedHash || typeof combinedHash !== "string" || !combinedHash.includes(":")) {
      return resolve(false);
    }
    const [salt, key] = combinedHash.split(":");
    crypto.scrypt(String(secret), salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      try {
        const keyBuffer = Buffer.from(key, "hex");
        if (keyBuffer.length !== derivedKey.length) return resolve(false);
        resolve(crypto.timingSafeEqual(keyBuffer, derivedKey));
      } catch {
        resolve(false);
      }
    });
  });
}

function generate4DigitPin() {
  const pinNum = crypto.randomInt(0, 10000);
  return String(pinNum).padStart(4, "0");
}

function getTotalSessionsForClass(studentClass) {
  const cls = String(studentClass || "01").trim().padStart(2, "0");
  if (cls === "09" || cls === "10") return 120;
  if (cls === "06" || cls === "07" || cls === "08") return 100;
  return 60;
}

function createBlankProgress(studentClass = "01") {
  const totalSessions = getTotalSessionsForClass(studentClass);
  const sessions = {};
  for (let i = 1; i <= totalSessions; i++) {
    sessions[i] = {
      unlocked: i === 1,
      completed: false,
      playgroundDone: false,
      score: null,
      attempts: 0,
      feedback: "Not started yet",
      updatedAt: null,
    };
  }
  let dateKey;
  try {
    dateKey = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch (_) {
    const d = new Date();
    dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  return {
    dateKey,
    secondsUsedToday: 0,
    dailyNewSessionsCompleted: 0,
    timerFrozen: false,
    devModeActive: false,
    studentOnline: false,
    studentHeartbeat: 0,
    liveActivity: "Offline",
    lastSyncTime: new Date().toLocaleTimeString(),
    sessions,
  };
}

module.exports = {
  hashSecret,
  verifySecret,
  generate4DigitPin,
  verifyIdToken,
  checkRateLimit,
  recordFailedAttempt,
  clearRateLimit,
  getTotalSessionsForClass,
  createBlankProgress,
};
