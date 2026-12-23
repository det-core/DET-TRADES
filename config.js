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
    PROJECT_ID: "dark-empire-technology",
    PRIVATE_KEY: "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDARiZ/iMUM5Cyx\n6Rye0Ar10osnI+5UIa29PWy6/ShaBkP6gfzpYFogEuHK9CJT3rURnQu/9RikXAqP\nX8uqPCVqciE6AovaIE2QE+S0bWUkXYQ1FKWytcAuKDkvaiuuu01dVerJ85JROD6A\nz2CCJWMSvdiZ4+gHVK3pAh6rqVgguwEb81TJdxxzinDi/iHLUmfuFrNunOLjLxLn\nogEzKLSNWGtQDjvXpJ/1lJJ2SZpYW8qu/KmRnRenD5k6CXR/+942z9AMRQLMiLYu\nr4iWnx3h9QPlWOUrFc0XeSYEGnOryWU6AxcZviAZRQL1tdy/3NLv0JvKA4VnlZIo\n7M8IMM9FAgMBAAECggEAG8cmvF8fOh+5lfxxKOqH4tWHoAsmB/E+VKw2n1nVW2gz\nUvzg8+XP2iQQNeOJFWfZQ1Gr3GWFqV0uHgzqHiPcCKGzdi+Jp+Tp1RUNV28Z4SPs\n5pmfNLni/r117DPhBWNEUpCH6qRDW8jjPXXNt2USXVH1zzR+FZe2G7HgNM8IOeC6\nEkn9CXSHLyBqG7VfohklsbWgE2XUdytKRAys3t2UD9b2ms9L4PtYoRzwuj6iX6RT\nVbiBJU/cvy8Z0vq57rveu+FsRUjQVuxqiXQqXOZYSzbZR7argHwl5gN8/99NeUYd\nqJEqg+SmuOvpHlio21XgRHR3dNtOLLmtOMQRmGtsMwKBgQD0l20/8mqVyoLk7H7r\nwOo+2YUu+lV2Siw/c0kM47J4bil3+Z3NXndNBbS9GbHjo2mkSt0jEL2flUW8sJDc\nzmA4WWSxvyDKHpQC9sFvNVHLDEQVB2pzH1/htQXkdGGJROWzRO4gzXzrwGJF7rot\n2cd/OahADXDyiC15bWfr3c+kLwKBgQDJPgVIH6KWZY22OEtX0PvyVROvGfqvZSCV\nQgpZHajHoF2Z/y+SRMMqVzGNDqHj6nUpvz/88+RpLw+thAtI8ThcYMFxJ1FNyi00\nu96xRMRRI4VFezsNP56Vl93l43EVnGwUvFIGbvU70jzOJ0SZX0ZTdrmJX1ohkJKL\nC8vFakLCywKBgQDVJBgJ/5+uBJloEEbR/nyiZD9RHsjWmfBRIo9n8gwWMjlk2VsQ\nGd/weKZ1myyPaFmo16w44F+97wCkW2EBab4jnJLI6fsS5u6oXotV86rhPEEf6iRz\nScXuFCecW2abjjR0sf6pCyhu8Gky88O+LOdSENZzasMgNlcaV6KVwect9QKBgBfv\nk4s/kAQZciCRU4zPY5gwPFYgXevMuHJoV3jACVotHdT6QDtCiIAZvOANNH46XdMo\nV0EL9Uf5fADkar8zScPbEkcWKRp6iKP0EIm/JyaLdgeMn7p0rbUXSiJUyheK8mQI\n/iybt/l0iRzwGL2xUlkNDwZi3AKQAo4dShBiEiy/AoGBAKRIZZ/8YIgp6i4d8yFC\nyOqi6sOM6TK+qMkOZ7x0VtRgMeYs8SWoXWEv6J5X79yJbX9qxTVXM6KDCHm8b+oQ\nyTuCYAsCZaqsYmSIWyobUAP7PZtDKItVZ+1Xl1v4n029On299jUOkIH55hhOZEef\ncF/+odmwhCBdx78f1GgFFzsF\n-----END PRIVATE KEY-----\n",
    CLIENT_EMAIL: "firebase-adminsdk-fbsvc@dark-empire-technology.iam.gserviceaccount.com",
    DATABASE_URL: "https://dark-empire-technology-default-rtdb.firebaseio.com",
  },

  // ── Firebase Web ────────────────────
  FIREBASE_WEB: {
    API_KEY: "AIzaSyB7Au_JYa65Z9EfnBEsmlOK9mWlP7zThmU",
    AUTH_DOMAIN: "dark-empire-technology.firebaseapp.com",
    PROJECT_ID: "dark-empire-technology",
    STORAGE_BUCKET: "dark-empire-technology.firebasestorage.app",
    MESSAGING_SENDER_ID: "175971421833",
    APP_ID: "1:175971421833:web:469a09ad0571da49628058",
    MEASUREMENT_ID: "G-Z8S3K1EZS3",
  },

  AUTH: { PASSWORD_MIN_LENGTH: 10 },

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
    OPENROUTER_APIKEY: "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",
    OPENROUTER_MODEL: "anthropic/claude-sonnet-4-5",
    OPENROUTER_FALLBACK_MODEL: "openai/gpt-4o",
  },

  // ── V2 Market intelligence providers ─────────────────────
  // Configure provider-specific URLs and keys before enabling live scanner/news.
  MARKET: {
    CANDLES_URL: "https://api.twelvedata.com",
    API_KEY: "01530ce01d4a4cd58601368cbd2fb367",
    CALENDAR_ENABLED: true,
    CALENDAR_URL: "https://showmytrades.com/api/public/calendar/v1",
    CALENDAR_API_KEY: "",
    WATCHLIST: ["EURUSD", "GBPUSD", "USDJPY", "USDCHF", "USDCAD", "AUDUSD", "NZDUSD", "XAUUSD"],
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
