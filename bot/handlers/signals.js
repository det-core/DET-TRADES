// ============================================================
//  Signal Feed Handler
//  Free: teaser | Weekly: 70% | Monthly: full
//  Dark Empire Technologies
// ============================================================

const { db, Collections } = require("../../services/firebase");
const { frame, row, biasEmoji, signalPaginationKeyboard, backKeyboard } = require("../utils/helpers");
const { getEffectivePlan } = require("../middleware/guards");

const PAGE_SIZE = 3;

// ── Show signals page ─────────────────────────────────────
async function showSignals(ctx, page = 0) {
  const plan = getEffectivePlan(ctx.detUser);

  const snap = await db
    .collection(Collections.SIGNALS)
    .where("active", "==", true)
    .orderBy("created_at", "desc")
    .get();

  const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const total = all.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const slice = all.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  if (total === 0) {
    const msg = frame("📡 SIGNALS", ["No active signals right now.", "", "Check back soon."]);
    if (ctx.callbackQuery) {
      await ctx.editMessageText(msg, { reply_markup: backKeyboard("menu_main") });
    } else {
      await ctx.reply(msg, { reply_markup: backKeyboard("menu_main") });
    }
    return;
  }

  const lines = [`Showing ${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, total)} of ${total}`, ""];

  for (const sig of slice) {
    lines.push(`├◆ ${sig.pair} — ${biasEmoji(sig.bias)} ${sig.bias}`);

    if (plan === "free") {
      lines.push("│   Entry, SL & TPs — Upgrade to view");
    } else {
      lines.push(row("│  Entry", `${sig.entry_zone?.from} — ${sig.entry_zone?.to}`));
      lines.push(row("│  SL", `${sig.stop_loss?.price}`));
      lines.push(row("│  TP1", `${sig.tp1?.price}`));

      if (plan === "weekly" || plan === "monthly") {
        if (sig.tp2) lines.push(row("│  TP2", `${sig.tp2?.price}`));
      }

      if (plan === "monthly") {
        if (sig.tp3) lines.push(row("│  TP3", `${sig.tp3?.price}`));
        if (sig.reasoning) lines.push(`│   ${sig.reasoning}`);
      } else {
        if (sig.tp3) lines.push("│   TP3  Monthly only");
      }
    }

    if (sig.outcome) {
      const outcomeMap = { win: " WIN", loss: " LOSS", breakeven: " BREAKEVEN" };
      lines.push(row("│  Result", outcomeMap[sig.outcome] || sig.outcome));
    }

    lines.push("│");
  }

  const text = frame(" LIVE SIGNALS", lines);
  const kb = signalPaginationKeyboard(page, total, pages);

  try {
    if (ctx.callbackQuery) {
      await ctx.editMessageText(text, { reply_markup: kb });
    } else {
      await ctx.reply(text, { reply_markup: kb });
    }
  } catch (_) {}
}

// ── Push new signal to all eligible users ─────────────────
async function broadcastSignal(bot, signal, signalId) {
  const snap = await db
    .collection(Collections.USERS)
    .where("banned", "==", false)
    .get();

  for (const doc of snap.docs) {
    const user = doc.data();
    if (!user.telegram_id) continue;

    const plan = user.subscription?.plan || "free";

    try {
      const lines = [
        `${biasEmoji(signal.bias)} ${signal.pair} — ${signal.bias}`,
        "",
      ];

      if (plan === "free") {
        lines.push(" Full details available on Weekly+ plan.");
        lines.push("", "Tap below to upgrade.");
      } else {
        lines.push(row("Entry", `${signal.entry_zone?.from} — ${signal.entry_zone?.to}`));
        lines.push(row("SL", `${signal.stop_loss?.price}`));
        lines.push(row("TP1", `${signal.tp1?.price}`));
        if ((plan === "weekly" || plan === "monthly") && signal.tp2) {
          lines.push(row("TP2", `${signal.tp2?.price}`));
        }
        if (plan === "monthly" && signal.tp3) {
          lines.push(row("TP3", `${signal.tp3?.price}`));
        }
      }

      await bot.telegram.sendMessage(
        Number(user.telegram_id),
        frame(" NEW SIGNAL", lines),
        {
          reply_markup: {
            inline_keyboard: plan === "free"
              ? [[{ text: " Upgrade Plan", callback_data: "menu_subscribe" }]]
              : [[{ text: " View All Signals", callback_data: "menu_signals" }]],
          },
        }
      );
    } catch (_) {}
  }
}

module.exports = { showSignals, broadcastSignal };
