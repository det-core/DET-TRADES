// ============================================================
//  services/firebase.js — Firebase Admin SDK Init
//  DET Trades | Dark Empire Technologies
// ============================================================

const admin = require("firebase-admin");
const config = require("../config");

let db, auth, rtdb;

function initFirebase() {
  if (admin.apps.length > 0) {
    db = admin.firestore(); auth = admin.auth(); rtdb = admin.database(); return;
  }
  const privateKey = config.FIREBASE.PRIVATE_KEY;
  const clientEmail = config.FIREBASE.CLIENT_EMAIL;
  if (!privateKey || !clientEmail || String(privateKey).startsWith("YOUR_") || String(clientEmail).startsWith("YOUR_")) {
    console.warn("⚠️ Firebase credentials not configured. Bot can start, but database-backed features will be unavailable.");
    return;
  }
  try {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: config.FIREBASE.PROJECT_ID,
        privateKey: String(privateKey).replace(/\\n/g, "\n"),
        clientEmail,
      }),
      databaseURL: config.FIREBASE.DATABASE_URL,
    });
    db = admin.firestore(); auth = admin.auth(); rtdb = admin.database();
    console.log("✅ Firebase Admin initialized — project:", config.FIREBASE.PROJECT_ID);
  } catch (error) {
    console.error("Firebase initialization failed:", error.message);
  }
}

initFirebase();

// ── Firestore Collections ─────────────────────────────────
const Collections = {
  USERS: "users",
  ANALYSES: "analyses",
  SUBSCRIPTIONS: "subscriptions",
  SIGNALS: "signals",
  NOTIFICATIONS: "notifications",
  COUPONS: "coupons",
  PLANS: "plans",
  REFERRALS: "referrals",
  BROADCASTS: "broadcasts",
  FLAGGED_IPS: "flagged_ips",
  APP_SETTINGS: "app_settings",
  SUPPORT_CHATS: "support_chats",
  TRANSACTIONS: "transactions",
  TRADE_JOURNAL: "trade_journal",
  PERFORMANCE_REPORTS: "performance_reports",
  AI_USAGE: "ai_usage",
  ADMIN_AUDIT_LOGS: "admin_audit_logs",
  SYSTEM_HEALTH: "system_health",
  MARKET_SNAPSHOTS: "market_snapshots",
  MARKET_EVENTS: "market_events",
  SIGNAL_EVENTS: "signal_events",
  USER_PREFERENCES: "user_preferences",
  BOT_SESSIONS: "bot_sessions",
};

// ── Helper: Get user document ─────────────────────────────
async function getUserDoc(uid) {
  const snap = await db.collection(Collections.USERS).doc(uid).get();
  return snap.exists ? { id: snap.id, ...snap.data() } : null;
}

// ── Helper: Update user document ─────────────────────────
async function updateUserDoc(uid, data) {
  await db.collection(Collections.USERS).doc(uid).set(data, { merge: true });
}

// ── Helper: Get app settings ──────────────────────────────
async function getAppSettings() {
  const snap = await db.collection(Collections.APP_SETTINGS).doc("general").get();
  return snap.exists ? snap.data() : {};
}

// ── Helper: Get plan pricing (admin can override defaults) ─
async function getPlanPricing() {
  const snap = await db.collection(Collections.APP_SETTINGS).doc("plans").get();
  return snap.exists ? snap.data() : null;
}

module.exports = {
  admin,
  db,
  auth,
  rtdb,
  Collections,
  getUserDoc,
  updateUserDoc,
  getAppSettings,
  getPlanPricing,
};
