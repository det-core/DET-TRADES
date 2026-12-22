// ============================================================
//  Maintenance • Must-Join • Auth • Plan Gate
//  DET Trades Telegram Bot | Dark Empire Technologies
// ============================================================

const config = require("../../config");
const { db, Collections, getUserDoc } = require("../../services/firebase");
const { frame, joinChannelsKeyboard, planLabel } = require("../utils/helpers");

// ── Is admin ──────────────────────────────────────────────
function isAdmin(telegramId) {
  return config.TELEGRAM.ADMIN_IDS.includes(Number(telegramId));
}

// ── Maintenance mode guard ────────────────────────────────
async function maintenanceGuard(ctx, next) {
  if (!config.TELEGRAM.MAINTENANCE_MODE) return next();
  if (isAdmin(ctx.from?.id)) return next();

  await ctx.reply(
    frame(
      "🕷️ MAINTENANCE",
      [
        "The bot is currently under maintenance.",
        "",
        "We'll be back shortly.",
        "Follow our channel for updates.",
      ],
      "DARK EMPIRE TECHNOLOGIES"
    )
  );
}

// ── Must-join channel guard ───────────────────────────────
async function channelGuard(ctx, next) {
  if (isAdmin(ctx.from?.id)) return next();

  // Load required channels from Firestore (live, not config cache)
  let channels = [];
  try {
    const snap = await db
      .collection(Collections.APP_SETTINGS)
      .doc("telegram")
      .get();
    channels = snap.exists ? snap.data().required_channels || [] : [];
  } catch (_) {
    channels = config.TELEGRAM.REQUIRED_CHANNELS || [];
  }

  if (channels.length === 0) return next();

  const notJoined = [];
  for (const ch of channels) {
    try {
      const username = ch.startsWith("@") ? ch.slice(1) : ch;
      const member = await ctx.telegram.getChatMember(
        `@${username}`,
        ctx.from.id
      );
      if (["left", "kicked"].includes(member.status)) {
        notJoined.push(ch.startsWith("@") ? ch : `@${ch}`);
      }
    } catch (_) {
      notJoined.push(ch.startsWith("@") ? ch : `@${ch}`);
    }
  }

  if (notJoined.length === 0) return next();

  const lines = [
    "To use DET Trades Bot you must",
    "join our official channel(s) first.",
    "",
    ...notJoined.map((c) => `📢 ${c}`),
    "",
    "Tap the buttons below to join,",
    "then press ✅ Check Again.",
  ];

  await ctx.reply(frame("🔒 ACCESS RESTRICTED", lines), {
    reply_markup: joinChannelsKeyboard(notJoined),
  });
}

// ── Attach user to context ────────────────────────────────
async function attachUser(ctx, next) {
  if (!ctx.from) return next();

  try {
    const snap = await db
      .collection(Collections.USERS)
      .where("telegram_id", "==", String(ctx.from.id))
      .limit(1)
      .get();

    if (!snap.empty) {
      ctx.detUser = { id: snap.docs[0].id, ...snap.docs[0].data() };
    } else {
      ctx.detUser = null;
    }
  } catch (_) {
    ctx.detUser = null;
  }

  ctx.isAdmin = isAdmin(ctx.from.id);
  return next();
}

// ── Require registered user ───────────────────────────────
async function requireAuth(ctx, next) {
  if (!ctx.detUser) {
    await ctx.reply(
      frame(
        "🔒 NOT REGISTERED",
        [
          "You need an account to use this feature.",
          "",
          "Use /start to register or login.",
        ]
      ),
      { reply_markup: { inline_keyboard: [[{ text: "🚀 Get Started", callback_data: "start_register" }]] } }
    );
    return;
  }

  if (ctx.detUser.banned) {
    await ctx.reply(
      frame(
        "🚫 ACCOUNT SUSPENDED",
        [
          "Your account has been suspended.",
          "",
          `Reason › ${ctx.detUser.ban_reason || "Violation of terms"}`,
          "",
          "Contact support to appeal.",
        ]
      )
    );
    return;
  }

  return next();
}

// ── Require plan level ────────────────────────────────────
function requirePlan(...plans) {
  return async (ctx, next) => {
    const userPlan = getEffectivePlan(ctx.detUser);
    if (plans.includes(userPlan)) return next();

    const required = plans.map(planLabel).join(" or ");
    await ctx.reply(
      frame(
        "🔒 UPGRADE REQUIRED",
        [
          "This feature is not available on your",
          `current plan: ${planLabel(userPlan)}`,
          "",
          `Required: ${required}`,
          "",
          "Upgrade to unlock this feature.",
        ]
      ),
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: "💳 View Plans", callback_data: "menu_subscribe" }],
            [{ text: "‹ Back", callback_data: "menu_main" }],
          ],
        },
      }
    );
  };
}

// ── Get effective plan (with bonus support) ───────────────
function getEffectivePlan(user) {
  if (!user) return "free";
  const bonusActive =
    user.bonus_access?.active &&
    user.bonus_access?.expires_at &&
    new Date() < new Date(user.bonus_access.expires_at);
  return bonusActive
    ? user.bonus_access.plan_during_bonus
    : user.subscription?.plan || "free";
}

module.exports = {
  maintenanceGuard,
  channelGuard,
  attachUser,
  requireAuth,
  requirePlan,
  getEffectivePlan,
  isAdmin,
};
