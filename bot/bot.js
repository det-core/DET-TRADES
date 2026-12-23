// ============================================================
//  bot/bot.js — DET Trades Telegram Bot Entry Point
//  Telegraf v4 | Dark Empire Technologies
// ============================================================

const { Telegraf } = require("telegraf");
const config = require("../config");

// ── Middleware ─────────────────────────────────────────────
const { maintenanceGuard, channelGuard, attachUser, requireAuth } = require("./middleware/guards");

// ── Handlers ──────────────────────────────────────────────
const {
  handleStart,
  handleRegistrationStep,
  handleCurrencySelect,
  handleLoginPrompt,
  handleLoginEmailStep,
  handleLoginPasswordStep,
  forgotPassword,
  handleForgotPassword,
  sendMainMenu,
} = require("./handlers/start");

const {
  startAnalysis,
  handlePairSelect,
  handleRiskSelect,
  handleCustomRiskInput,
  handlePhoto,
} = require("./handlers/analysis");

const { showSignals } = require("./handlers/signals");

const {
  showProfile,
  startUpdateBalance,
  handleProfileStep,
  handleCurrencyUpdate,
  showHistory,
  showReferral,
  showSupport,
  handleSupportMessage,
  showHelp,
  showAccountSettings,
  startPasswordChange,
  handlePasswordChange,
  startEmailChange,
  handleEmailChange,
} = require("./handlers/profile");

const { showPlans, initiatePayment, verifyPayment } = require("./handlers/subscription");

const {
  showAdminHelp,
  showStats,
  banUser,
  unbanUser,
  activateUser,
  giftSubscription,
  deactivateUser,
  lookupUser,
  postSignal,
  setOutcome,
  adminBroadcast,
  addChannel,
  removeChannel,
  listChannels,
  setMaintenance,
  setButtons,
  replyToUser,
} = require("./handlers/admin");

const session = require("./services/session");
const { isAdmin } = require("./middleware/guards");
const v2 = require("./handlers/v2");
const { startScheduler } = require("../services/monitoring/scheduler");

// ── Init bot ──────────────────────────────────────────────
const bot = new Telegraf(config.TELEGRAM.BOT_TOKEN);

// ── Global middleware stack ───────────────────────────────
bot.use(maintenanceGuard);
bot.use(channelGuard);
bot.use(attachUser);

// ── /start ────────────────────────────────────────────────
bot.start(handleStart);

// ── User commands ─────────────────────────────────────────
bot.command("analyze", requireAuth, startAnalysis);
bot.command("signals", requireAuth, (ctx) => showSignals(ctx, 0));
bot.command("history", requireAuth, showHistory);
bot.command("profile", requireAuth, showProfile);
bot.command("referral", requireAuth, showReferral);
bot.command("subscribe", requireAuth, showPlans);
bot.command("support", requireAuth, showSupport);
bot.command("help", showHelp);
bot.command("forgotpassword", forgotPassword);
bot.command("marketwatch", requireAuth, v2.marketWatchCommand);
bot.command("calculator", requireAuth, v2.calculator);
bot.command("journal", requireAuth, v2.journalCommand);
bot.command("report", requireAuth, v2.reportCommand);
bot.command("scan", requireAuth, v2.scanCommand);
bot.command("news", requireAuth, v2.newsCommand);
bot.command("menu", requireAuth, (ctx) => sendMainMenu(ctx, ctx.detUser));

// ── Admin commands ────────────────────────────────────────
function adminOnly(handler) {
  return async (ctx) => {
    if (!isAdmin(ctx.from?.id)) {
      return ctx.reply("Admin only.");
    }
    return handler(ctx);
  };
}

function adminCmd(name, handler) {
  bot.command(name, adminOnly(async (ctx) => {
    const args = ctx.message.text.trim().split(/\s+/).slice(1);
    return handler(ctx, args);
  }));
}

bot.command("admin", adminOnly(showAdminHelp));
bot.command("stats", adminOnly(showStats));
bot.command("health", adminOnly(v2.healthCommand));
bot.command("aiusage", adminOnly(v2.aiUsageCommand));
bot.command("analytics", adminOnly(v2.analyticsCommand));
bot.command("signalstats", adminOnly(v2.signalStatsCommand));
adminCmd("ban", banUser);
adminCmd("unban", unbanUser);
adminCmd("activate", activateUser);
adminCmd("gift", giftSubscription);
adminCmd("shutdown", async (ctx) => {
  const { execFile } = require("child_process");
  await ctx.reply("Shutdown requested. PM2 will stop DET TRADES; start it again from your server when needed.");
  execFile("pm2", ["stop", "det-trades-bot"], (err) => {
    if (err) console.error("PM2 shutdown failed; ensure this bot is managed by PM2:", err.message);
  });
});
adminCmd("restart", async (ctx) => {
  const { execFile } = require("child_process");
  await ctx.reply("Restart requested. PM2 will restart DET TRADES.");
  execFile("pm2", ["restart", "det-trades-bot"], (err) => {
    if (err) console.error("PM2 restart failed; ensure this bot is managed by PM2:", err.message);
  });
});
adminCmd("deactivate", deactivateUser);
adminCmd("lookup", lookupUser);
adminCmd("signal", postSignal);
adminCmd("outcome", setOutcome);
adminCmd("broadcast", adminBroadcast);
adminCmd("addchannel", addChannel);
adminCmd("removechannel", removeChannel);
bot.command("channels", adminOnly(listChannels));
adminCmd("maintenance", setMaintenance);
adminCmd("buttons", setButtons);
adminCmd("reply", replyToUser);

// ── Inline button callbacks ───────────────────────────────
bot.on("callback_query", async (ctx) => {
  const data = ctx.callbackQuery.data;
  if (!data || data === "noop") return ctx.answerCbQuery();

  await ctx.answerCbQuery();

  // ── Channel join check ──────────────────────────────────
  if (data === "check_joined") {
    return handleStart(ctx);
  }

  // ── Auth flows ──────────────────────────────────────────
  if (data === "login_prompt") return handleLoginPrompt(ctx);
  if (data === "start_register") return handleStart(ctx);

  // ── Main menu ───────────────────────────────────────────
  if (data === "menu_main") {
    if (!ctx.detUser) return handleStart(ctx);
    return sendMainMenu(ctx, ctx.detUser);
  }

  // ── Registration currency — NO auth required ────────────
  if (data.startsWith("reg_currency_")) {
    const currency = data.replace("reg_currency_", "");
    return handleCurrencySelect(ctx, currency);
  }

  // ── Require auth for all other menu actions ───────────────
  if (!ctx.detUser) {
    return ctx.reply("Use /start to register or login.");
  }

  // ── Menu routing ────────────────────────────────────────
  if (data === "menu_analyze") return startAnalysis(ctx);
  if (data === "menu_signals") return showSignals(ctx, 0);
  if (data === "menu_history") return showHistory(ctx);
  if (data === "menu_profile") return showProfile(ctx);
  if (data === "menu_referral") return showReferral(ctx);
  if (data === "menu_subscribe") return showPlans(ctx);
  if (data === "menu_support") return showSupport(ctx);
  if (data === "menu_help") return showHelp(ctx);
  if (data === "menu_account_settings") return showAccountSettings(ctx);
  if (data === "account_change_password") return startPasswordChange(ctx);
  if (data === "account_change_email") return startEmailChange(ctx);
  if (data === "menu_marketwatch") return v2.marketWatchCommand(ctx);

  // ── Pair selection ───────────────────────────────────────
  if (data.startsWith("pair_")) {
    const pair = data.replace("pair_", "");
    if (pair === "custom") {
      session.update(String(ctx.from.id), { step: "analysis_pair" });
      return ctx.editMessageText("Type your custom pair (e.g. NZDCAD, BTCUSD):");
    }
    return handlePairSelect(ctx, pair);
  }

  // ── Risk selection ────────────────────────────────────────
  if (data.startsWith("risk_")) {
    const val = data.replace("risk_", "");
    return handleRiskSelect(ctx, val);
  }

  // ── Signals pagination ────────────────────────────────────
  if (data.startsWith("signals_page_")) {
    const page = parseInt(data.replace("signals_page_", "")) || 0;
    return showSignals(ctx, page);
  }

  // ── Subscription ──────────────────────────────────────────
  if (data === "subscribe_weekly") return initiatePayment(ctx, "weekly");
  if (data === "subscribe_monthly") return initiatePayment(ctx, "monthly");

  // ── Payment verify ────────────────────────────────────────
  if (data.startsWith("verify_")) {
    const ref = data.replace("verify_", "");
    return verifyPayment(ctx, ref);
  }

  // ── Profile updates ───────────────────────────────────────
  if (data === "profile_update_balance") return startUpdateBalance(ctx);
  if (data === "profile_update_currency") {
    return ctx.editMessageText(
      "Select your account currency:",
      {
        reply_markup: {
          inline_keyboard: [
            [
              { text: "🇺🇸 USD", callback_data: "profile_currency_USD" },
              { text: "🇳🇬 NGN", callback_data: "profile_currency_NGN" },
            ],
            [{ text: "‹ Back", callback_data: "menu_profile" }],
          ],
        },
      }
    );
  }
  if (data.startsWith("profile_currency_")) {
    const currency = data.replace("profile_currency_", "");
    return handleCurrencyUpdate(ctx, currency);
  }
});

// ── Photo handler ─────────────────────────────────────────
bot.on("photo", async (ctx) => {
  if (!ctx.detUser) return;
  await handlePhoto(ctx);
});

// ── Text handler (catches multi-step flows) ───────────────
bot.on("text", async (ctx) => {
  if (!ctx.from) return;
  const tgId = String(ctx.from.id);
  const step = session.getStep(tgId);

  // Registration + login flows — handled BEFORE auth check
  if (["register_name", "register_email", "register_password", "register_balance"].includes(step)) return handleRegistrationStep(ctx);
  if (step === "login_email") return handleLoginEmailStep(ctx);
  if (step === "login_password") return handleLoginPasswordStep(ctx);
  if (step === "forgot_password_email") return handleForgotPassword(ctx);
  if (step === "account_change_password") return handlePasswordChange(ctx);
  if (step === "account_change_email") return handleEmailChange(ctx);

  // Analysis custom risk
  if (step === "analysis_risk_custom") {
    if (!ctx.detUser) return;
    return handleCustomRiskInput(ctx);
  }

  // Analysis custom pair
  if (step === "analysis_pair") {
    if (!ctx.detUser) return;
    const pair = ctx.message.text.trim().toUpperCase().replace(/[^A-Z]/g, "");
    if (pair.length < 3) return ctx.reply("Enter a valid pair (e.g. EURUSD):");
    return handlePairSelect(ctx, pair);
  }

  // Profile update flow
  if (step === "profile_balance") {
    if (!ctx.detUser) return;
    return handleProfileStep(ctx);
  }

  // Support message
  if (step === "support_message") {
    if (!ctx.detUser) return;
    return handleSupportMessage(ctx);
  }
});

// ── Error handler ─────────────────────────────────────────
bot.catch((err, ctx) => {
  console.error(`Bot error for ${ctx.updateType}:`, err.message);
});

// ── Launch ────────────────────────────────────────────────
async function launchBot() {
  await session.init();
  startScheduler();
  if (config.TELEGRAM.USE_WEBHOOK && config.TELEGRAM.WEBHOOK_URL) {
    // Webhook mode (production)
    await bot.telegram.setWebhook(`${config.TELEGRAM.WEBHOOK_URL}/bot-webhook`);
    console.log("DET started in WEBHOOK mode");
    return bot;
  }

  // Polling mode (development)
  await bot.launch();
  console.log("DET Trades Bot started in POLLING mode");
  console.log("║  Dark Empire Technologies");
  console.log(`║  Bot: ${config.TELEGRAM.BOT_USERNAME}`);

  process.once("SIGINT", () => bot.stop("SIGINT"));
  process.once("SIGTERM", () => bot.stop("SIGTERM"));

  return bot;
}

module.exports = { bot, launchBot };
