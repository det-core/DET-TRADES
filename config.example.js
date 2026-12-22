// Local configuration for DET Trades V2. Keep this file private; do not commit real credentials.
// ============================================================
//  DET TRADES — config.js
//  Dark Empire Technologies | fx.darkempiretech.eu.
// ============================================================

const config = {

  // ── App ────────────────────────────────────────────────────
  APP: {
    NAME: "DET Trades",
    BRAND: "Dark Empire Technologies",
    DOMAIN: "https://fx.darkempiretech.eu.cc",
    PORT: 4010,
    ENV: "production",
    JWT_SECRET: "CHANGE_THIS_TO_A_LONG_RANDOM_SECRET",
    JWT_EXPIRES_IN: "7d",
    JWT_REMEMBER_EXPIRES_IN: "30d",
  },

  // ── Firebase Admin SDK ────────────────────────────────────
  FIREBASE: {
    PROJECT_ID: "jarvis-det",
    PRIVATE_KEY: "YOUR_FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY",
    CLIENT_EMAIL: "YOUR_FIREBASE_SERVICE_ACCOUNT_EMAIL",
    DATABASE_URL: "https://jarvis-det-default-rtdb.firebaseio.com",
  },

  // ── Firebase Web ────────────────────
  FIREBASE_WEB: {
    API_KEY: "YOUR_FIREBASE_WEB_API_KEY",
    AUTH_DOMAIN: "jarvis-det.firebaseapp.com",
    PROJECT_ID: "jarvis-det",
    STORAGE_BUCKET: "jarvis-det.firebasestorage.app",
    MESSAGING_SENDER_ID: "797806372245",
    APP_ID: "1:797806372245:web:327f31b02d3b64ca44829c",
    MEASUREMENT_ID: "G-220VFR3EJS",
  },

  // ── Paystack ──────────────────────────────────────────────
  PAYSTACK: {
    SECRET_KEY: "YOUR_PAYSTACK_SECRET_KEY",
    PUBLIC_KEY: "YOUR_PAYSTACK_PUBLIC_KEY",
    WEBHOOK_SECRET: "YOUR_PAYSTACK_WEBHOOK_SECRET", // ← set a custom string in Paystack dashboard → Webhooks
  },

  // ── AI Providers ──────────────────────────────────────────
  AI: {
    ANTHROPIC_API_KEY: "YOUR_ANTHROPIC_API_KEY",         // Optional
    ANTHROPIC_MODEL: "claude-sonnet-4-20250514",
    OPENROUTER_APIKEY: "YOUR_OPENROUTER_API_KEY",
    OPENROUTER_MODEL: "anthropic/claude-sonnet-4-5",
    OPENROUTER_FALLBACK_MODEL: "openai/gpt-4o",
  },

  // ── V2 Market intelligence providers ─────────────────────
  // Configure provider-specific URLs and keys before enabling live scanner/news.
  MARKET: {
    CANDLES_URL: "",
    API_KEY: "",
    CALENDAR_URL: "",
    CALENDAR_API_KEY: "",
  },

  // ── Telegram Bot ──────────────────────────────────────────
  TELEGRAM: {
    BOT_TOKEN: "9052437571:AAFChlhzoE9KJ-mCgbO-gIuAw714BBe6ImE",
    BOT_USERNAME: "@belzibulbbot",
    ADMIN_IDS: [8907831144],
    MAINTENANCE_MODE: false,
    INLINE_BUTTONS: true,
    REQUIRED_CHANNELS: [],
    WEBHOOK_URL: "",
    USE_WEBHOOK: false,
  },

  // ── Subscription Plans ────────────────────────────────────
  PLANS: {
    FREE: {
      id: "free",
      name: "Free",
      price: 0,
      analyses_per_day: 2,
      analyses_per_week: 5,
      tp_count: 1,  
      has_reasoning: false,
      has_risk_setup: false,
      has_history: false,     
      has_signal_feed: true,     
      has_support_chat: false,
    },
    WEEKLY: {
      id: "weekly",
      name: "Weekly",
      price: 500000,
      analyses_per_day: 3,
      analyses_per_week: 15,
      tp_count: 3,
      has_reasoning: true,
      has_risk_setup: true,
      has_history: true,
      has_signal_feed: true,     
      has_support_chat: false,
    },
    MONTHLY: {
      id: "monthly",
      name: "Monthly",
      price: 1500000,
      analyses_per_day: null,
      analyses_per_week: null,
      tp_count: 3,
      has_reasoning: true,
      has_risk_setup: true,
      has_history: true,
      has_signal_feed: true,       
      has_support_chat: true,
    },
  },

  // ── Referral System ───────────────────────────────────────
  REFERRAL: {
    ENABLED: true,
    REWARD_HOURS: 6,
    REFERRED_BONUS_ANALYSES: 1,
    MILESTONE_3_REFS: "1_week",
    MILESTONE_10_REFS: "1_month",
    SELF_REFERRAL_BLOCK: true,
  },

  // ── Upload / Storage ──────────────────────────────────────
  UPLOADS: {
    CHAT_IMAGES_PATH: "./uploads/chat-images",
    ANALYSIS_IMAGES_PATH: "./uploads/analysis",
    MAX_CHAT_IMAGE_SIZE_MB: 2,
    MAX_ANALYSIS_IMAGE_SIZE_MB: 10,
    ALLOWED_TYPES: ["image/jpeg", "image/png", "image/webp"],
    CHAT_IMAGE_RETENTION_DAYS: 30,
    ANALYSIS_IMAGE_RETENTION_DAYS: 7,
  },

  // ── Rate Limiting & IP Protection ─────────────────────────
  SECURITY: {
    RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000,
    RATE_LIMIT_MAX_GENERAL: 100,
    RATE_LIMIT_MAX_AUTH: 10,
    RATE_LIMIT_MAX_ANALYSIS: 20,
    IP_FLAG_THRESHOLD: 3,
    IP_BLOCK_THRESHOLD: 5,
    VPN_DETECTION_API: "http://ip-api.com/json",
  },

  // ── CORS ──────────────────────────────────────────────────
  CORS: {
    ALLOWED_ORIGINS: [
      "https://fx.darkempiretech.eu.cc",
      "http://localhost:3000",
      "http://localhost:5500",
      "http://127.0.0.1:5500",
    ],
  },

};

module.exports = config;
