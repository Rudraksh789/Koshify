const admin = require("firebase-admin");

let db = null;
let auth = null;

function parseServiceAccount(rawConfig) {
  if (!rawConfig) return null;
  if (typeof rawConfig === "object") return rawConfig;

  let str = String(rawConfig).trim();

  if ((str.startsWith('"') && str.endsWith('"')) || (str.startsWith("'") && str.endsWith("'"))) {
    str = str.slice(1, -1).trim();
  }

  if (!str.startsWith("{")) {
    try {
      const decoded = Buffer.from(str, "base64").toString("utf8").trim();
      if (decoded.startsWith("{")) {
        str = decoded;
      }
    } catch (_) {}
  }

  let parsed = JSON.parse(str);
  if (typeof parsed === "string") {
    parsed = JSON.parse(parsed);
  }
  return parsed;
}

function getFirebaseAdmin() {
  if (!admin.apps.length) {
    const rawConfig = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!rawConfig) {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON environment variable is missing.");
    }

    let serviceAccount;
    try {
      serviceAccount = parseServiceAccount(rawConfig);
    } catch (err) {
      throw new Error("Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON: " + err.message);
    }

    if (!serviceAccount || !serviceAccount.client_email || !serviceAccount.private_key) {
      throw new Error(
        "FIREBASE_SERVICE_ACCOUNT_JSON is malformed or missing required fields ('client_email', 'private_key', or 'project_id')."
      );
    }

    if (serviceAccount.private_key && typeof serviceAccount.private_key === "string") {
      serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
    }

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: serviceAccount.project_id || "upi-vidya",
    });
  }

  if (!db) {
    db = admin.firestore();
  }
  if (!auth) {
    auth = admin.auth();
  }

  return { admin, db, auth };
}

module.exports = {
  getFirebaseAdmin,
  get admin() {
    return getFirebaseAdmin().admin;
  },
  get db() {
    return getFirebaseAdmin().db;
  },
  get auth() {
    return getFirebaseAdmin().auth;
  },
};
