// ============================================================
//  Admin Commands
//  Dark Empire Technologies
// ============================================================

const { db, Collections, updateUserDoc } = require("../../services/firebase");
const session = require("../services/session");
const { frame, row, planLabel } = require("../utils/helpers");
const { getEffectivePlan } = require("../middleware/guards");
const { broadcastSignal } = require("./signals");
const config = require("../../config");

// ── Admin help ─────────────────────────────────────────────
async function showAdminHelp(ctx) {
  const lines = [
    "├◆ USER & SUBSCRIPTION MANAGEMENT",
    "│  /ban <tg_id> [reason]",
    "│  /unban <tg_id>",
    "│  /activate <tg_id> <weekly|monthly> <days>",
    "│  /gift <tg_id> <weekly|monthly> <days> [reason]",
    "│  /deactivate <tg_id>",
    "│  /lookup <tg_id or @username>",
    "",
    "├◆ SIGNAL MANAGEMENT",
    "│  /signal <PAIR> <BULLISH|BEARISH> <entry_from> <entry_to> <SL> <TP1> [TP2] [TP3]",
    "│  /outcome <signal_id> <win|loss|breakeven>",
    "│  /signalstats",
    "",
    "├◆ USER COMMUNICATION",
    "│  /broadcast <all|free|weekly|monthly> <message>",
    "│  /reply <tg_id> <message>",
    "",
    "├◆ CHANNEL & BOT SETTINGS",
    "│  /addchannel <@username>",
    "│  /removechannel <@username>",
    "│  /channels",
    "│  /maintenance <on|off>",
    "│  /buttons <on|off>",
    "",
    "├◆ MONITORING",
    "│  /stats",
    "│  /health",
    "│  /analytics",
    "│  /aiusage",
    "",
    "├◆ PROCESS CONTROL (PM2 REQUIRED)",
    "│  /shutdown",
    "│  /restart",
    "",
    "User commands: /start /analyze /signals /history /profile /referral",
    "/subscribe /support /help /forgotpassword /marketwatch",
    "/calculator /journal /report /scan /news /menu"
  ];
  await ctx.reply(frame("ADMIN PANEL", lines));
}

// ── /stats ────────────────────────────────────────────────
async function showStats(ctx) {
  const usersSnap = await db.collection(Collections.USERS).get();
  const users = usersSnap.docs.map((d) => d.data());

  const total = users.length;
  const free = users.filter((u) => (u.subscription?.plan || "free") === "free").length;
  const weekly = users.filter((u) => u.subscription?.plan === "weekly").length;
  const monthly = users.filter((u) => u.subscription?.plan === "monthly").length;
  const banned = users.filter((u) => u.banned).length;
  const withTg = users.filter((u) => u.telegram_id).length;

  const today = new Date().toDateString();
  const analysesToday = users.reduce((acc, u) => {
    return acc + (u.analyses_date === today ? u.analyses_today || 0 : 0);
  }, 0);

  await ctx.reply(
    frame("📊 BOT STATISTICS", [
      row("Total Users", total),
      row("With Telegram", withTg),
      row("Free", free),
      row("Weekly", weekly),
      row("Monthly", monthly),
      row("Banned", banned),
      "",
      row("Analyses Today", analysesToday),
      "",
      row("Maintenance", config.TELEGRAM.MAINTENANCE_MODE ? "ON" : "OFF"),
      row("Buttons", config.TELEGRAM.INLINE_BUTTONS !== false ? "ON" : "OFF"),
    ])
  );
}

// ── /ban ──────────────────────────────────────────────────
async function banUser(ctx, args) {
  const [tgId, ...reasonParts] = args;
  if (!tgId) return ctx.reply("Usage: /ban <tg_id> <reason>");

  const reason = reasonParts.join(" ") || "Violation of terms";
  const snap = await db.collection(Collections.USERS).where("telegram_id", "==", tgId).limit(1).get();

  if (snap.empty) return ctx.reply(frame("❌ NOT FOUND", [`No user with TG ID: ${tgId}`]));

  await snap.docs[0].ref.update({
    banned: true,
    ban_reason: reason,
    banned_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  try {
    await ctx.telegram.sendMessage(
      Number(tgId),
      frame("🚫 ACCOUNT SUSPENDED", [
        "Your account has been suspended.",
        "",
        `Reason › ${reason}`,
        "",
        "Contact support to appeal.",
      ])
    );
  } catch (_) {}

  await ctx.reply(frame("USER BANNED SUCCESFULLY", [row("TG ID", tgId), row("Reason", reason)]));
}

// ── /unban ────────────────────────────────────────────────
async function unbanUser(ctx, args) {
  const [tgId] = args;
  if (!tgId) return ctx.reply("Usage: /unban <tg_id>");

  const snap = await db.collection(Collections.USERS).where("telegram_id", "==", tgId).limit(1).get();
  if (snap.empty) return ctx.reply(frame("❌ NOT FOUND", [`No user with TG ID: ${tgId}`]));

  await snap.docs[0].ref.update({
    banned: false,
    ban_reason: null,
    unbanned_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  try {
    await ctx.telegram.sendMessage(
      Number(tgId),
      frame("ACCOUNT RESTORED", [
        "Your account suspension has been lifted.",
        "Welcome back.",
      ])
    );
  } catch (_) {}

  await ctx.reply(frame("USER UNBANNED SUCCESFULLY", [row("TG ID", tgId)]));
}

// ── /activate ─────────────────────────────────────────────
async function activateUser(ctx, args) {
  const [tgId, plan, daysStr] = args;
  if (!tgId || !plan) return ctx.reply("Usage: /activate <tg_id> <weekly|monthly> <days>");

  if (!["weekly", "monthly"].includes(plan)) return ctx.reply("Plan must be weekly or monthly");

  const days = parseInt(daysStr) || (plan === "weekly" ? 7 : 30);
  const expires = new Date(Date.now() + days * 24 * 3600 * 1000).toISOString();

  const snap = await db.collection(Collections.USERS).where("telegram_id", "==", tgId).limit(1).get();
  if (snap.empty) return ctx.reply(frame("❌ NOT FOUND", [`No user with TG ID: ${tgId}`]));

  await snap.docs[0].ref.update({
    subscription: {
      plan,
      expires_at: expires,
      activated_at: new Date().toISOString(),
      activated_by: "admin",
    },
    updated_at: new Date().toISOString(),
  });

  try {
    await ctx.telegram.sendMessage(
      Number(tgId),
      frame("PLAN ACTIVATED", [
        row("Plan", planLabel(plan)),
        row("Days", days),
        row("Expires", new Date(expires).toLocaleDateString("en-GB")),
        "",
        "Enjoy your access! 🕷️",
      ])
    );
  } catch (_) {}

  await ctx.reply(
    frame("PLAN ACTIVATED", [row("TG ID", tgId), row("Plan", planLabel(plan)), row("Days", days)])
  );
}


// ── /gift — complimentary subscription with audit metadata ──
async function giftSubscription(ctx, args) {
  const [tgId, plan, daysText, ...reasonParts] = args;
  if (!tgId || !["weekly", "monthly"].includes(plan)) return ctx.reply("Usage: /gift <tg_id> <weekly|monthly> <days> [reason]");
  const days = Number.parseInt(daysText, 10);
  if (!Number.isInteger(days) || days < 1 || days > 365) return ctx.reply("Days must be between 1 and 365.");
  const snap = await db.collection(Collections.USERS).where("telegram_id", "==", String(tgId)).limit(1).get();
  if (snap.empty) return ctx.reply(`No user found with Telegram ID ${tgId}.`);
  const expires = new Date(Date.now() + days * 86400000).toISOString();
  const reason = reasonParts.join(" ").slice(0, 240) || "Complimentary access";
  await snap.docs[0].ref.update({
    subscription: { plan, expires_at: expires, activated_at: new Date().toISOString(), activated_by: String(ctx.from.id), source: "admin_gift", gift_reason: reason },
    updated_at: new Date().toISOString()
  });
  try { await ctx.telegram.sendMessage(Number(tgId), frame("YOU RECEIVED A GIFT SUBSCRIPTION", [row("Plan", planLabel(plan)), row("Duration", `${days} days`), row("Expires", new Date(expires).toLocaleDateString("en-GB")), row("Reason", reason)])); } catch (_) {}
  return ctx.reply(frame("GIFT SUBSCRIPTION ACTIVATED", [row("Recipient", tgId), row("Plan", planLabel(plan)), row("Duration", `${days} days`), row("Expires", new Date(expires).toLocaleDateString("en-GB")), row("Reason", reason)]));
}

// ── /deactivate ───────────────────────────────────────────
async function deactivateUser(ctx, args) {
  const [tgId] = args;
  if (!tgId) return ctx.reply("Usage: /deactivate <tg_id>");

  const snap = await db.collection(Collections.USERS).where("telegram_id", "==", tgId).limit(1).get();
  if (snap.empty) return ctx.reply(frame("❌ NOT FOUND", [`No user with TG ID: ${tgId}`]));

  await snap.docs[0].ref.update({
    subscription: { plan: "free", expires_at: null },
    updated_at: new Date().toISOString(),
  });

  try {
    await ctx.telegram.sendMessage(
      Number(tgId),
      frame("PLAN CHANGED", [
        "Your subscription has been changed to Free.",
        "",
        "Contact support for more information.",
      ])
    );
  } catch (_) {}

  await ctx.reply(frame("PLAN DEACTIVATED", [row("TG ID", tgId), row("Plan", "Free")]));
}

// ── /lookup ───────────────────────────────────────────────
async function lookupUser(ctx, args) {
  const [identifier] = args;
  if (!identifier) return ctx.reply("Usage: /lookup <tg_id or @username>");

  let snap;
  if (identifier.startsWith("@")) {
    const username = identifier.slice(1);
    snap = await db.collection(Collections.USERS).where("telegram_username", "==", username).limit(1).get();
  } else {
    snap = await db.collection(Collections.USERS).where("telegram_id", "==", identifier).limit(1).get();
  }

  if (snap.empty) return ctx.reply(frame("❌ NOT FOUND", [`No user: ${identifier}`]));

  const u = snap.docs[0].data();
  const plan = getEffectivePlan(u);

  await ctx.reply(
    frame("🔍 USER LOOKUP", [
      row("Name", u.name),
      row("Email", u.email),
      row("TG ID", u.telegram_id || "—"),
      row("TG User", u.telegram_username ? `@${u.telegram_username}` : "—"),
      "",
      row("Plan", planLabel(plan)),
      row("Expires", u.subscription?.expires_at ? new Date(u.subscription.expires_at).toLocaleDateString("en-GB") : "—"),
      row("Banned", u.banned ? `YES — ${u.ban_reason || ""}` : "NO"),
      "",
      row("Analyses Today", u.analyses_today || 0),
      row("Referrals", u.referral_count || 0),
      row("Joined", u.created_at ? new Date(u.created_at).toLocaleDateString("en-GB") : "—"),
      "",
      row("UID", snap.docs[0].id),
    ])
  );
}

// ── /signal ───────────────────────────────────────────────
async function postSignal(ctx, args) {
  // /signal EURUSD BULLISH 1.0850 1.0870 1.0820 1.0910 1.0950 1.1000
  const [pair, bias, entryFrom, entryTo, sl, tp1, tp2, tp3] = args;
  if (!pair || !bias || !entryFrom || !entryTo || !sl || !tp1) {
    return ctx.reply(
      "Usage: /signal <PAIR> <BULLISH|BEARISH> <entry_from> <entry_to> <stop_loss> <tp1> [tp2] [tp3]"
    );
  }

  const signal = {
    pair: pair.toUpperCase(),
    bias: bias.toUpperCase(),
    entry_zone: { from: parseFloat(entryFrom), to: parseFloat(entryTo) },
    stop_loss: { price: parseFloat(sl) },
    tp1: { price: parseFloat(tp1) },
    tp2: tp2 ? { price: parseFloat(tp2) } : null,
    tp3: tp3 ? { price: parseFloat(tp3) } : null,
    active: true,
    outcome: null,
    created_by: String(ctx.from.id),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    source: "telegram_admin",
  };

  const ref = await db.collection(Collections.SIGNALS).add(signal);

  await ctx.reply(
    frame("SIGNAL POSTED", [
      row("ID", ref.id),
      row("Pair", signal.pair),
      row("Bias", signal.bias),
      "",
      "Broadcasting to all users...",
    ])
  );

  // Broadcast
  await broadcastSignal(ctx.telegram ? { telegram: ctx.telegram } : ctx, signal, ref.id);
  await ctx.reply("Broadcast complete.");
}

// ── /outcome ──────────────────────────────────────────────
async function setOutcome(ctx, args) {
  const [signalId, outcome] = args;
  if (!signalId || !outcome) return ctx.reply("Usage: /outcome <signal_id> <win|loss|breakeven>");
  if (!["win", "loss", "breakeven"].includes(outcome)) return ctx.reply("Outcome must be: win, loss, or breakeven");

  await db.collection(Collections.SIGNALS).doc(signalId).update({
    outcome,
    outcome_set_at: new Date().toISOString(),
  });

  const iconMap = { win: "✅", loss: "❌", breakeven: "➖" };
  await ctx.reply(frame("✅ OUTCOME SET", [row("Signal", signalId), row("Result", `${iconMap[outcome]} ${outcome.toUpperCase()}`)]));
}

// ── /broadcast ────────────────────────────────────────────
async function adminBroadcast(ctx, args) {
  const [target, ...msgParts] = args;
  const message = msgParts.join(" ");
  if (!target || !message) return ctx.reply("Usage: /broadcast <all|free|weekly|monthly> <message>");

  const snap = await db.collection(Collections.USERS).where("banned", "==", false).get();
  let sent = 0;

  for (const doc of snap.docs) {
    const user = doc.data();
    if (!user.telegram_id) continue;
    // Filter by plan in JS (Firestore nested field filtering is unreliable)
    if (target !== "all") {
      const userPlan = user.subscription?.plan || "free";
      if (userPlan !== target) continue;
    }
    try {
      await ctx.telegram.sendMessage(
        Number(user.telegram_id),
        frame("📢 ANNOUNCEMENT", [message])
      );
      sent++;
    } catch (_) {}
  }

  await ctx.reply(frame("BROADCAST SENT", [row("Target", target), row("Delivered", sent)]));
}

// ── /addchannel ───────────────────────────────────────────
async function addChannel(ctx, args) {
  const [username] = args;
  if (!username) return ctx.reply("Usage: /addchannel @username");

  const ch = username.startsWith("@") ? username : `@${username}`;

  const settingRef = db.collection(Collections.APP_SETTINGS).doc("telegram");
  const snap = await settingRef.get();
  const existing = snap.exists ? snap.data().required_channels || [] : [];

  if (existing.includes(ch)) return ctx.reply(`${ch} is already in the list.`);

  existing.push(ch);
  await settingRef.set({ required_channels: existing }, { merge: true });

  await ctx.reply(frame("CHANNEL ADDED", [row("Channel", ch), row("Total Required", existing.length)]));
}

// ── /removechannel ────────────────────────────────────────
async function removeChannel(ctx, args) {
  const [username] = args;
  if (!username) return ctx.reply("Usage: /removechannel @username");

  const ch = username.startsWith("@") ? username : `@${username}`;

  const settingRef = db.collection(Collections.APP_SETTINGS).doc("telegram");
  const snap = await settingRef.get();
  const existing = snap.exists ? snap.data().required_channels || [] : [];

  const updated = existing.filter((c) => c !== ch);
  await settingRef.set({ required_channels: updated }, { merge: true });

  await ctx.reply(frame("CHANNEL REMOVED", [row("Channel", ch), row("Remaining", updated.length)]));
}

// ── /channels ─────────────────────────────────────────────
async function listChannels(ctx) {
  const snap = await db.collection(Collections.APP_SETTINGS).doc("telegram").get();
  const channels = snap.exists ? snap.data().required_channels || [] : [];

  const lines = channels.length > 0 ? channels.map((c, i) => `${i + 1}. ${c}`) : ["No required channels set."];
  await ctx.reply(frame("📢 REQUIRED CHANNELS", lines));
}

// ── /maintenance ──────────────────────────────────────────
async function setMaintenance(ctx, args) {
  const [state] = args;
  if (!["on", "off"].includes(state)) return ctx.reply("Usage: /maintenance <on|off>");

  config.TELEGRAM.MAINTENANCE_MODE = state === "on";
  await db.collection(Collections.APP_SETTINGS).doc("telegram").set(
    { maintenance_mode: state === "on" },
    { merge: true }
  );

  await ctx.reply(
    frame("MAINTENANCE MODE", [
      row("Status", state === "on" ? "ENABLED" : "DISABLED"),
      "",
      state === "on"
        ? "Only admins can use DET."
        : "DET IS NOW OPEN TO ALL USERS.",
    ])
  );
}

// ── /buttons ──────────────────────────────────────────────
async function setButtons(ctx, args) {
  const [state] = args;
  if (!["on", "off"].includes(state)) return ctx.reply("Usage: /buttons <on|off>");

  config.TELEGRAM.INLINE_BUTTONS = state === "on";
  await db.collection(Collections.APP_SETTINGS).doc("telegram").set(
    { inline_buttons: state === "on" },
    { merge: true }
  );

  await ctx.reply(
    frame("INLINE BUTTONS", [
      row("Status", state === "on" ? "ENABLED" : "DISABLED"),
    ])
  );
}

// ── /reply ────────────────────────────────────────────────
async function replyToUser(ctx, args) {
  const [tgId, ...msgParts] = args;
  const message = msgParts.join(" ");
  if (!tgId || !message) return ctx.reply("Usage: /reply <tg_id> <message>");

  try {
    await ctx.telegram.sendMessage(
      Number(tgId),
      frame("SUPPORT REPLY", [message, "", "— DET Trades Support"])
    );
    await ctx.reply(`Replied to ${tgId}`);
  } catch (err) {
    await ctx.reply(`❌ Failed: ${err.message}`);
  }
}

module.exports = {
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
};
