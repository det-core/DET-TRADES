// ============================================================
//  Chart Analysis Flow
//  Dark Empire Technologies
// ============================================================

const fs = require("fs");
const path = require("path");
const https = require("https");
const { v4: uuidv4 } = require("uuid");

const { db, Collections, updateUserDoc } = require("../../services/firebase");
const { analyzeChart } = require("../../services/aiAnalysis");
const session = require("../services/session");
const {
  frame,
  row,
  biasEmoji,
  confidenceBar,
  loadingAnimation,
  riskPresetKeyboard,
  backKeyboard,
  mainMenuKeyboard,
  formatCurrency,
} = require("../utils/helpers");
const { getEffectivePlan } = require("../middleware/guards");
const config = require("../../config");

const UPLOAD_DIR = config.UPLOADS?.ANALYSIS_IMAGES_PATH || "./uploads/analysis";

// ── Start analysis flow ───────────────────────────────────
async function startAnalysis(ctx) {
  const tgId = String(ctx.from.id);
  const plan = getEffectivePlan(ctx.detUser);

  // Check daily limit
  const limitCheck = checkDailyLimit(ctx.detUser, plan);
  if (!limitCheck.allowed) {
    return ctx.reply(
      frame("⛔ LIMIT REACHED", [
        limitCheck.reason,
        "",
        "Upgrade your plan for more analyses.",
      ]),
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: "💳 Upgrade Plan", callback_data: "menu_subscribe" }],
            [{ text: "‹ Back", callback_data: "menu_main" }],
          ],
        },
      }
    );
  }

  session.set(tgId, { step: "analysis_pair" });

  await ctx.reply(
    frame("📊 CHART ANALYSIS", [
      "Enter the currency pair you want",
      "to analyze:",
      "",
      "Examples: EURUSD  XAUUSD  GBPJPY",
    ]),
    {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "EURUSD", callback_data: "pair_EURUSD" },
            { text: "XAUUSD", callback_data: "pair_XAUUSD" },
            { text: "GBPUSD", callback_data: "pair_GBPUSD" },
          ],
          [
            { text: "USDJPY", callback_data: "pair_USDJPY" },
            { text: "GBPJPY", callback_data: "pair_GBPJPY" },
            { text: "USDCAD", callback_data: "pair_USDCAD" },
          ],
          [{ text: "Type Custom Pair", callback_data: "pair_custom" }],
          [{ text: "‹ Back", callback_data: "menu_main" }],
        ],
      },
    }
  );
}

// ── Pair selected ─────────────────────────────────────────
async function handlePairSelect(ctx, pair) {
  const tgId = String(ctx.from.id);
  const plan = getEffectivePlan(ctx.detUser);
  const isPremium = plan === "weekly" || plan === "monthly";

  session.update(tgId, { step: isPremium ? "analysis_risk" : "analysis_daily", pair });

  const replyFn = async (text, opts) => {
    if (ctx.callbackQuery) {
      try { return await ctx.editMessageText(text, opts); } catch (_) {}
    }
    return ctx.reply(text, opts);
  };

  if (isPremium) {
    const currency = ctx.detUser.account_currency || "USD";
    const balance = ctx.detUser.account_balance || 0;

    await replyFn(
      frame("RISK SETUP", [
        `Pair      › ${pair}`,
        `Currency  › ${currency}`,
        `Balance   › ${formatCurrency(balance, currency)}`,
        "",
        "How much are you risking on this trade?",
        "(Select or enter custom amount)",
      ]),
      { reply_markup: riskPresetKeyboard(currency) }
    );
  } else {
    await replyFn(
      frame("UPLOAD CHART", [
        `Pair › ${pair}`,
        "",
        "Send your DAILY (1D) timeframe chart",
        "as a photo now.",
      ])
    );
  }
}

// ── Risk amount selected ──────────────────────────────────
async function handleRiskSelect(ctx, amount) {
  const tgId = String(ctx.from.id);
  const sess = session.get(tgId);
  const currency = ctx.detUser.account_currency || "USD";

  if (amount === "custom") {
    session.update(tgId, { step: "analysis_risk_custom" });
    await ctx.editMessageText(
      frame("CUSTOM RISK", [
        `Currency › ${currency}`,
        "",
        "Type your risk amount:",
      ])
    );
    return;
  }

  if (amount === "skip") {
    session.update(tgId, { step: "analysis_daily", risk_amount: null });
  } else {
    session.update(tgId, { step: "analysis_daily", risk_amount: parseFloat(amount) });
  }

  await ctx.editMessageText(
    frame("UPLOAD DAILY (1D) CHART", [
      `Pair   › ${sess.pair}`,
      `Risk   › ${amount === "skip" ? "Skipped" : formatCurrency(amount, currency)}`,
      "",
      "Now send your DAILY (1D) timeframe",
      "chart as a photo.",
    ])
  );
}

// ── Custom risk text input ────────────────────────────────
async function handleCustomRiskInput(ctx) {
  const tgId = String(ctx.from.id);
  const sess = session.get(tgId);
  if (sess?.step !== "analysis_risk_custom") return false;

  const amount = parseFloat(ctx.message.text.replace(/,/g, ""));
  if (isNaN(amount) || amount <= 0) {
    await ctx.reply("Invalid amount. Enter a number (e.g. 50 or 10000):");
    return true;
  }

  session.update(tgId, { step: "analysis_daily", risk_amount: amount });
  const currency = ctx.detUser.account_currency || "USD";
  await ctx.reply(
    frame("UPLOAD DAILY (1D) CHART", [
      `Pair   › ${sess.pair}`,
      `Risk   › ${formatCurrency(amount, currency)}`,
      "",
      "Now send your DAILY (1D) timeframe",
      "chart as a photo.",
    ])
  );
  return true;
}

// ── Handle photo uploads ──────────────────────────────────
async function handlePhoto(ctx) {
  const tgId = String(ctx.from.id);
  const sess = session.get(tgId);
  if (!sess || !["analysis_daily", "analysis_4h", "analysis_1h", "analysis_15m"].includes(sess.step)) return false;

  const photo = ctx.message.photo[ctx.message.photo.length - 1];
  const fileUrl = await ctx.telegram.getFileLink(photo.file_id);
  const localPath = await downloadFile(fileUrl.href, `${uuidv4()}.jpg`);

  const next = {
    analysis_daily: { step: "analysis_4h", field: "imgDaily", title: "UPLOAD 4H CHART", prompt: "Daily chart received. Now send your 4-hour (4H) chart." },
    analysis_4h: { step: "analysis_1h", field: "img4h", title: "UPLOAD 1H CHART", prompt: "4H chart received. Now send your 1-hour (1H) chart." },
    analysis_1h: { step: "analysis_15m", field: "img1h", title: "UPLOAD 15M CHART", prompt: "1H chart received. Now send your 15-minute (15M) chart." },
  };
  if (next[sess.step]) {
    const n=next[sess.step];
    session.update(tgId, { step:n.step, [n.field]:localPath });
    await ctx.reply(frame(n.title,[`Pair › ${sess.pair}`,"Chart received.","",n.prompt]));
    return true;
  }
  if (sess.step === "analysis_15m") {
    session.update(tgId, { step: "analysis_processing", img15m: localPath });
    await runAnalysis(ctx, tgId);
    return true;
  }

  return false;
}

// ── Run AI analysis ───────────────────────────────────────
async function runAnalysis(ctx, tgId) {
  const sess = session.get(tgId);
  const plan = getEffectivePlan(ctx.detUser);

  const loadMsg = await ctx.reply("ʟᴏᴀᴅɪɴɢ...");
  await loadingAnimation(ctx, loadMsg.message_id);

  try {
    const result = await analyzeChart({
      pair: sess.pair,
      imageDailyPath: sess.imgDaily,
      image4hPath: sess.img4h,
      image1hPath: sess.img1h,
      image15mPath: sess.img15m,
      riskAmount: sess.risk_amount || null,
      accountBalance: ctx.detUser.account_balance || null,
      accountCurrency: ctx.detUser.account_currency || "USD",
      plan,
    });

    // Update usage counts
    await incrementAnalysisCount(ctx.detUser.id);

    // Save to history
    await saveAnalysisHistory(ctx.detUser.id, sess.pair, result, plan);

    // Format and send result
    await ctx.telegram.editMessageText(
      ctx.chat.id,
      loadMsg.message_id,
      undefined,
      formatResult(result, plan, ctx.detUser)
    );

    // Send action buttons below result
    await ctx.reply("─".repeat(30), {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "Analyze Another", callback_data: "menu_analyze" },
            { text: "View Signals", callback_data: "menu_signals" },
          ],
          [{ text: "Main Menu", callback_data: "menu_main" }],
        ],
      },
    });
  } catch (err) {
    await ctx.telegram.editMessageText(
      ctx.chat.id,
      loadMsg.message_id,
      undefined,
      frame("❌ ANALYSIS FAILED", [
        err.message || "AI service unavailable.",
        "",
        "Please try again in a moment.",
      ])
    );
  } finally {
    // Cleanup temp images
    try {
      if (sess.imgDaily) fs.unlinkSync(sess.imgDaily);
      if (sess.img4h) fs.unlinkSync(sess.img4h);
      if (sess.img1h) fs.unlinkSync(sess.img1h);
      if (sess.img15m) fs.unlinkSync(sess.img15m);
    } catch (_) {}
    session.clear(tgId);
  }
}

// ── Format analysis result ────────────────────────────────
function formatResult(r, plan, user) {
  const isPremium = plan === "weekly" || plan === "monthly";
  const isMonthly = plan === "monthly";
  const currency = user.account_currency || "USD";
  const biasIcon = biasEmoji(r.bias);

  const lines = [
    row("Pair", r.pair),
    row("Session", r.market_session || "—"),
    "",
    row("Bias", `${biasIcon} ${r.bias} (${r.bias_strength || "UNCONFIRMED"})`),
    row("Confidence", confidenceBar(r.confidence_score)),
  ];
  const hasSetup = r.bias !== "NEUTRAL" && r.entry_zone && r.entry_zone.from != null && r.entry_zone.to != null && r.stop_loss?.price != null;
  if (hasSetup) {
    lines.push("", "├◆ ENTRY", row("Zone", `${r.entry_zone.from} — ${r.entry_zone.to}`));
    if (r.entry_zone.description) lines.push(`│  ${r.entry_zone.description}`);
    lines.push("", "├◆ STOP LOSS", row("Price", `${r.stop_loss.price}`), row("Pips", `${r.stop_loss.pips ?? "—"}`));
  } else {
    lines.push("", "NO TRADE SETUP", "│  The timeframes do not provide enough aligned evidence.");
  }

  if (isPremium && r.stop_loss?.lot_size) {
    lines.push(row("Lot Size", r.stop_loss.lot_size));
    if (r.stop_loss?.risk_amount) {
      lines.push(row("Risk", formatCurrency(r.stop_loss.risk_amount, currency)));
    }
  }

  if (hasSetup) {
    lines.push("", "├◆ TARGETS");
    if (r.tp1?.price != null) lines.push(row("TP1", `${r.tp1.price}  (${r.tp1.rr_ratio || "—"})`));
    if (isPremium) {
      if (r.tp2?.price != null) lines.push(row("TP2", `${r.tp2.price}  (${r.tp2.rr_ratio || "—"})`));
      if (r.tp3?.price != null) lines.push(row("TP3", `${r.tp3.price}  (${r.tp3.rr_ratio || "—"})`));
    } else lines.push("│  TP2, TP3 — Upgrade to Weekly+");
  }

  if (r.reasoning) {
    lines.push("", "├◆ MULTI-TIMEFRAME REASONING");
    for (const [key,label] of [["1d","DAILY"],["4h","4H"],["1h","1H"],["15m","15M"],["alignment","ALIGNMENT"]]) if (r.reasoning[key]) lines.push(`│  ${label} › ${r.reasoning[key]}`);
    if (r.reasoning.invalidation) lines.push(`│  ⚠ ${r.reasoning.invalidation}`);
  } else if (!isMonthly && isPremium) {
    lines.push("", "│  Full reasoning, Upgrade to Monthly");
  } else if (!isPremium) {
    lines.push("", "│  Reasoning & extra TPs, Upgrade");
  }

  lines.push("", `│  ⚠ ${r.risk_warning || "Trade at your own risk."}`);

  return frame(`📊 ${r.pair} ANALYSIS`, lines.filter((l) => l !== null));
}

// ── Download file from Telegram CDN ──────────────────────
function downloadFile(url, filename) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const dest = path.join(UPLOAD_DIR, filename);
    const file = fs.createWriteStream(dest);
    https.get(url, (res) => {
      if (res.statusCode !== 200) { res.resume(); file.close(); fs.unlink(dest,()=>{}); return reject(new Error(`Telegram image download failed: HTTP ${res.statusCode}`)); }
      res.pipe(file);
      file.on("finish", () => { file.close(); resolve(dest); });
    }).on("error", (err) => { file.destroy(); fs.unlink(dest,()=>{}); reject(err); });
  });
}

// ── Increment analysis usage counter ─────────────────────
async function incrementAnalysisCount(uid) {
  const user = (await db.collection(Collections.USERS).doc(uid).get()).data();
  const today = new Date().toDateString();
  const weekStart = getWeekStart();

  let { analyses_today = 0, analyses_this_week = 0, analyses_date, analyses_week_start } = user;

  if (analyses_date !== today) analyses_today = 0;
  if (analyses_week_start !== weekStart) analyses_this_week = 0;

  await db.collection(Collections.USERS).doc(uid).update({
    analyses_today: analyses_today + 1,
    analyses_this_week: analyses_this_week + 1,
    analyses_date: today,
    analyses_week_start: weekStart,
    updated_at: new Date().toISOString(),
  });
}

// ── Check daily limit ─────────────────────────────────────
function checkDailyLimit(user, plan) {
  const planCfg = config.PLANS[plan.toUpperCase()];
  if (!planCfg) return { allowed: true };

  const today = new Date().toDateString();
  const weekStart = getWeekStart();

  let daily = user.analyses_today || 0;
  let weekly = user.analyses_this_week || 0;

  if (user.analyses_date !== today) daily = 0;
  if (user.analyses_week_start !== weekStart) weekly = 0;

  if (planCfg.analyses_per_day !== null && daily >= planCfg.analyses_per_day) {
    return { allowed: false, reason: `Daily limit of ${planCfg.analyses_per_day} reached. Resets tomorrow.` };
  }
  if (planCfg.analyses_per_week !== null && weekly >= planCfg.analyses_per_week) {
    return { allowed: false, reason: `Weekly limit of ${planCfg.analyses_per_week} reached.` };
  }

  return { allowed: true };
}

// ── Save to analysis history ──────────────────────────────
async function saveAnalysisHistory(uid, pair, result, plan) {
  await db.collection(Collections.ANALYSES).add({
    uid,
    pair,
    bias: result.bias,
    bias_strength: result.bias_strength,
    confidence_score: result.confidence_score,
    entry_zone: result.entry_zone,
    stop_loss: result.stop_loss,
    tp1: result.tp1,
    tp2: result.tp2 || null,
    tp3: result.tp3 || null,
    market_session: result.market_session,
    provider: result.provider,
    plan_at_time: plan,
    analyzed_at: result.analyzed_at || new Date().toISOString(),
    source: "telegram",
  });
}

// ── Week start helper ─────────────────────────────────────
function getWeekStart() {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay());
  return d.toDateString();
}

module.exports = {
  startAnalysis,
  handlePairSelect,
  handleRiskSelect,
  handleCustomRiskInput,
  handlePhoto,
};
