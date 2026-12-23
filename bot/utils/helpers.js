// ============================================================
//  bot/utils/helpers.js — Design, Animation & Keyboard Utils
//  DET Trades Telegram Bot | Dark Empire Technologies
// ============================================================

const config = require("../../config");

// ── Sleep helper ──────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Design: wrap any content in DET frame ─────────────────
function frame(title, lines, footer = "DARK EMPIRE TECHNOLOGIES") {
  const body = lines.map((l) => `│  ${l}`).join("\n");
  return `┌⪼❏ ${title}\n├◆\n${body}\n│\n└ ❏ ${footer}`;
}

// ── Design: section divider inside a frame ────────────────
function section(label) {
  return `├◆ ${label}`;
}

// ── Design: key-value row ─────────────────────────────────
function row(key, value) {
  const pad = " ".repeat(Math.max(0, 12 - key.length));
  return `${key}${pad}› ${value}`;
}

// ── Bias emoji ────────────────────────────────────────────
function biasEmoji(bias) {
  if (!bias) return "⚪";
  const b = bias.toUpperCase();
  if (b === "BULLISH") return "🟢";
  if (b === "BEARISH") return "🔴";
  return "⚪";
}

// ── Confidence bar ────────────────────────────────────────
function confidenceBar(score) {
  const pct = Math.min(100, Math.max(0, parseInt(score) || 0));
  const filled = Math.round(pct / 10);
  const bar = "█".repeat(filled) + "▒".repeat(10 - filled);
  return `《 ${bar} 》${pct}%`;
}

// ── Loading animation ─────────────────────────────────────
async function loadingAnimation(ctx, msgId) {
  const stages = [
    "《 █▒▒▒▒▒▒▒▒▒▒▒》10%",
    "《 ████▒▒▒▒▒▒▒▒》30%",
    "《 ███████▒▒▒▒▒》50%",
    "《 ██████████▒▒》80%",
    "《 ████████████》100%",
    "𝙻𝙾𝙰𝙳𝙸𝙽𝙶 𝙲𝙾𝙼𝙿𝙻𝙴𝚃𝙴𝙳 🕷️.....",
  ];

  for (const stage of stages) {
    await sleep(350);
    try {
      await ctx.telegram.editMessageText(
        ctx.chat.id,
        msgId,
        undefined,
        `┌⪼❏ DET TRADES\n├◆ 𝗣𝗥𝗢𝗖𝗘𝗦𝗦𝗜𝗡𝗚\n│\n│  ${stage}\n│\n└ ❏ DARK EMPIRE TECHNOLOGIES`
      );
    } catch (_) {}
  }
}

// ── Keyboards ─────────────────────────────────────────────
function useButtons() {
  return config.TELEGRAM.INLINE_BUTTONS !== false;
}

function mainMenuKeyboard() {
  if (!useButtons()) return null;
  return {
    inline_keyboard: [
      [
        { text: "📊 Analyze Chart", callback_data: "menu_analyze" },
        { text: "📡 Signals", callback_data: "menu_signals" },
      ],
      [
        { text: "💳 Subscribe", callback_data: "menu_subscribe" },
        { text: "📂 History", callback_data: "menu_history" },
      ],
      [
        { text: "💬 Support", callback_data: "menu_support" },
        { text: "👤 Profile", callback_data: "menu_profile" },
      ],
      [
        { text: "🔗 Referral", callback_data: "menu_referral" },
        { text: "❓ Help", callback_data: "menu_help" },
      ],
      [
        { text: "🛰 Market Watch", callback_data: "menu_marketwatch" },
        { text: "🎓 Forex Academy", callback_data: "menu_academy" },
      ],
    ],
  };
}

function backKeyboard(target = "menu_main") {
  if (!useButtons()) return null;
  return {
    inline_keyboard: [[{ text: "‹ Back", callback_data: target }]],
  };
}

function subscribeKeyboard(plans) {
  if (!useButtons()) return null;
  const rows = [];
  if (plans.weekly) {
    rows.push([
      {
        text: `⚡ Weekly — ₦${(plans.weekly.price / 100).toLocaleString()}`,
        callback_data: "subscribe_weekly",
      },
    ]);
  }
  if (plans.monthly) {
    rows.push([
      {
        text: `👑 Monthly — ₦${(plans.monthly.price / 100).toLocaleString()}`,
        callback_data: "subscribe_monthly",
      },
    ]);
  }
  rows.push([{ text: "‹ Back", callback_data: "menu_main" }]);
  return { inline_keyboard: rows };
}

function signalPaginationKeyboard(page, total, pages) {
  if (!useButtons()) return null;
  const row = [];
  if (page > 0) row.push({ text: "‹ Prev", callback_data: `signals_page_${page - 1}` });
  row.push({ text: `${page + 1} / ${pages}`, callback_data: "noop" });
  if (page < pages - 1) row.push({ text: "Next ›", callback_data: `signals_page_${page + 1}` });
  return {
    inline_keyboard: [row, [{ text: "‹ Back", callback_data: "menu_main" }]],
  };
}

function riskPresetKeyboard(currency = "USD") {
  if (!useButtons()) return null;
  const sym = currency === "NGN" ? "₦" : "$";
  const presets =
    currency === "NGN"
      ? ["2000", "5000", "10000", "25000"]
      : ["10", "25", "50", "100"];
  return {
    inline_keyboard: [
      presets.map((v) => ({
        text: `${sym}${parseInt(v).toLocaleString()}`,
        callback_data: `risk_${v}`,
      })),
      [{ text: "✏️ Custom Amount", callback_data: "risk_custom" }],
      [{ text: "⏭ Skip Risk Setup", callback_data: "risk_skip" }],
    ],
  };
}

function joinChannelsKeyboard(channels) {
  if (!channels || channels.length === 0) return null;
  const rows = channels.map((ch) => [
    {
      text: `📢 Join ${ch}`,
      url: `https://t.me/${ch.replace("@", "")}`,
    },
  ]);
  rows.push([{ text: "✅ I've Joined — Check Again", callback_data: "check_joined" }]);
  return { inline_keyboard: rows };
}

function confirmKeyboard(yesData, noData = "menu_main") {
  if (!useButtons()) return null;
  return {
    inline_keyboard: [
      [
        { text: "✅ Confirm", callback_data: yesData },
        { text: "✖ Cancel", callback_data: noData },
      ],
    ],
  };
}

// ── Plan display name + emoji ─────────────────────────────
function planLabel(plan) {
  const map = { free: "🆓 Free", weekly: "⚡ Weekly", monthly: "👑 Monthly" };
  return map[plan] || "🆓 Free";
}

// ── Format currency ───────────────────────────────────────
function formatCurrency(amount, currency = "USD") {
  const sym = currency === "NGN" ? "₦" : "$";
  return `${sym}${parseFloat(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// ── Escape MarkdownV2 ─────────────────────────────────────
function escMd(text) {
  return String(text).replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, "\\$&");
}

module.exports = {
  sleep,
  frame,
  section,
  row,
  biasEmoji,
  confidenceBar,
  loadingAnimation,
  mainMenuKeyboard,
  backKeyboard,
  subscribeKeyboard,
  signalPaginationKeyboard,
  riskPresetKeyboard,
  joinChannelsKeyboard,
  confirmKeyboard,
  planLabel,
  formatCurrency,
  escMd,
  useButtons,
};
