// ============================================================
//  Profile, History, Referral, Support
//  Dark Empire Technologies
// ============================================================

const { db, Collections, updateUserDoc } = require("../../services/firebase");
const session = require("../services/session");
const {
  frame,
  row,
  planLabel,
  formatCurrency,
  backKeyboard,
  mainMenuKeyboard,
} = require("../utils/helpers");
const { getEffectivePlan } = require("../middleware/guards");
const config = require("../../config");
const authentication = require("../../services/authentication");

// ── /profile ──────────────────────────────────────────────
async function showProfile(ctx) {
  const user = ctx.detUser;
  const plan = getEffectivePlan(user);
  const currency = user.account_currency || "USD";
  const balance = user.account_balance || 0;

  const expiry = user.subscription?.expires_at
    ? new Date(user.subscription.expires_at).toLocaleDateString("en-GB")
    : "—";

  const lines = [
    row("Name", user.name),
    row("Email", user.email),
    row("TG", `@${user.telegram_username || "—"}`),
    "",
    row("Plan", planLabel(plan)),
    row("Expires", expiry),
    "",
    row("Currency", currency),
    row("Balance", formatCurrency(balance, currency)),
    "",
    row("Analyses Today", user.analyses_today || 0),
    row("Analyses Week", user.analyses_this_week || 0),
    row("Referrals", user.referral_count || 0),
    row("Ref Code", user.referral_code || "—"),
  ];

  const kb = {
    inline_keyboard: [
      [
        { text: " Update Balance", callback_data: "profile_update_balance" },
        { text: " Change Currency", callback_data: "profile_update_currency" },
      ],
      [{ text: "🔐 Account Security", callback_data: "menu_account_settings" }],
      [{ text: "‹ Back", callback_data: "menu_main" }],
    ],
  };

  const text = frame("👤 MY PROFILE", lines);
  if (ctx.callbackQuery) {
    await ctx.editMessageText(text, { reply_markup: kb });
  } else {
    await ctx.reply(text, { reply_markup: kb });
  }
}

// ── Update balance flow ───────────────────────────────────
async function startUpdateBalance(ctx) {
  const tgId = String(ctx.from.id);
  session.set(tgId, { step: "profile_balance" });
  await ctx.editMessageText(
    frame("✏️ UPDATE BALANCE", [
      `Current › ${formatCurrency(ctx.detUser.account_balance || 0, ctx.detUser.account_currency || "USD")}`,
      "",
      "Enter your new account balance:",
    ])
  );
}

async function handleProfileStep(ctx) {
  const tgId = String(ctx.from.id);
  const sess = session.get(tgId);
  if (!sess) return false;

  if (sess.step === "profile_balance") {
    const amount = parseFloat(ctx.message.text.replace(/,/g, ""));
    if (isNaN(amount) || amount <= 0) {
      await ctx.reply("Enter a valid number:");
      return true;
    }
    await updateUserDoc(ctx.detUser.id, {
      account_balance: amount,
      updated_at: new Date().toISOString(),
    });
    ctx.detUser.account_balance = amount;
    session.clear(tgId);
    await ctx.reply(
      frame(" BALANCE UPDATED", [
        row("New Balance", formatCurrency(amount, ctx.detUser.account_currency || "USD")),
        "",
        "All future risk calculations will use this.",
      ]),
      { reply_markup: backKeyboard("menu_profile") }
    );
    return true;
  }

  return false;
}

async function handleCurrencyUpdate(ctx, currency) {
  await updateUserDoc(ctx.detUser.id, {
    account_currency: currency,
    updated_at: new Date().toISOString(),
  });
  await ctx.editMessageText(
    frame(" CURRENCY UPDATED", [
      row("Currency", currency),
      "",
      "Risk calculations updated.",
    ]),
    { reply_markup: backKeyboard("menu_profile") }
  );
}

// ── /history ──────────────────────────────────────────────
async function showHistory(ctx) {
  const plan = getEffectivePlan(ctx.detUser);

  const limitMap = { free: 3, weekly: 10, monthly: 30 };
  const limit = limitMap[plan] || 3;

  const snap = await db
    .collection(Collections.ANALYSES)
    .where("uid", "==", ctx.detUser.id)
    .orderBy("analyzed_at", "desc")
    .limit(limit)
    .get();

  if (snap.empty) {
    const text = frame("📂 HISTORY", ["No analyses yet.", "", "Use Analyze to get started."]);
    if (ctx.callbackQuery) {
      await ctx.editMessageText(text, { reply_markup: backKeyboard("menu_main") });
    } else {
      await ctx.reply(text, { reply_markup: backKeyboard("menu_main") });
    }
    return;
  }

  const lines = [`Showing last ${snap.size} analyses`, ""];

  snap.docs.forEach((doc, i) => {
    const d = doc.data();
    const date = d.analyzed_at
      ? new Date(d.analyzed_at).toLocaleDateString("en-GB")
      : "—";
    const biasMap = { BULLISH: "🟢", BEARISH: "🔴", NEUTRAL: "⚪" };
    const icon = biasMap[d.bias] || "⚪";
    lines.push(`${i + 1}. ${d.pair}  ${icon} ${d.bias}  —  ${date}`);
  });

  if (plan === "free") {
    lines.push("", "Last 10 analyses, Upgrade to Weekly+");
  } else if (plan === "weekly") {
    lines.push("", "Last 30 analyses, Upgrade to Monthly");
  }

  const text = frame("📂 ANALYSIS HISTORY", lines);
  if (ctx.callbackQuery) {
    await ctx.editMessageText(text, { reply_markup: backKeyboard("menu_main") });
  } else {
    await ctx.reply(text, { reply_markup: backKeyboard("menu_main") });
  }
}

// ── /referral ─────────────────────────────────────────────
async function showReferral(ctx) {
  const user = ctx.detUser;
  const code = user.referral_code || "—";
  const botUsername = config.TELEGRAM.BOT_USERNAME || "@DETTradesBot";
  const link = `https://t.me/${botUsername.replace("@", "")}?start=${code}`;

  const lines = [
    "Invite traders and earn rewards.",
    "",
    row("Your Code", code),
    row("Your Link", link),
    "",
    row("Total Refs", user.referral_count || 0),
    "",
    "├◆ MILESTONES",
    "│  3 refs  › 1 week free access",
    "│  10 refs › 1 month free access",
  ];

  const text = frame("🔗 REFERRAL PROGRAM", lines);
  if (ctx.callbackQuery) {
    await ctx.editMessageText(text, {
      reply_markup: {
        inline_keyboard: [
          [{ text: "📋 Copy Link", switch_inline_query: link }],
          [{ text: "‹ Back", callback_data: "menu_main" }],
        ],
      },
    });
  } else {
    await ctx.reply(text, { reply_markup: backKeyboard("menu_main") });
  }
}

// ── /support ──────────────────────────────────────────────
async function showSupport(ctx) {
  const plan = getEffectivePlan(ctx.detUser);

  if (plan !== "monthly") {
    const text = frame("💬 SUPPORT", [
      "Direct support is available on",
      "the Monthly plan only.",
      "",
      "Upgrade to get 1-on-1 support.",
    ]);
    if (ctx.callbackQuery) {
      await ctx.editMessageText(text, {
        reply_markup: {
          inline_keyboard: [
            [{ text: "👑 Upgrade to Monthly", callback_data: "subscribe_monthly" }],
            [{ text: "‹ Back", callback_data: "menu_main" }],
          ],
        },
      });
    } else {
      await ctx.reply(text);
    }
    return;
  }

  const tgId = String(ctx.from.id);
  session.set(tgId, { step: "support_message" });

  const text = frame("💬 SUPPORT", [
    "Monthly plan — Direct Support",
    "",
    "Type your message or question",
    "and we'll respond shortly.",
  ]);

  if (ctx.callbackQuery) {
    await ctx.editMessageText(text, { reply_markup: backKeyboard("menu_main") });
  } else {
    await ctx.reply(text);
  }
}

async function handleSupportMessage(ctx) {
  const tgId = String(ctx.from.id);
  const sess = session.get(tgId);
  if (sess?.step !== "support_message") return false;

  const message = ctx.message.text;
  session.clear(tgId);

  // Save to Firestore
  await db.collection(Collections.SUPPORT_CHATS).add({
    uid: ctx.detUser.id,
    telegram_id: tgId,
    telegram_username: ctx.from.username || null,
    name: ctx.detUser.name,
    message,
    status: "open",
    created_at: new Date().toISOString(),
  });

  // Notify admins
  for (const adminId of config.TELEGRAM.ADMIN_IDS) {
    try {
      await ctx.telegram.sendMessage(
        adminId,
        frame("💬 SUPPORT REQUEST", [
          row("From", ctx.detUser.name),
          row("TG", `@${ctx.from.username || tgId}`),
          row("Plan", planLabel(getEffectivePlan(ctx.detUser))),
          "",
          message,
          "",
          `Reply: /reply ${tgId} <message>`,
        ])
      );
    } catch (_) {}
  }

  await ctx.reply(
    frame("MESSAGE SENT", [
      "Your support request has been received.",
      "",
      "Our team will respond shortly.",
    ]),
    { reply_markup: backKeyboard("menu_main") }
  );
  return true;
}

async function showAccountSettings(ctx){return ctx.editMessageText(frame("ACCOUNT SECURITY",[row("Email",ctx.detUser.email),row("Email verified",ctx.detUser.email_verified?"Yes":"Not confirmed")]),{reply_markup:{inline_keyboard:[[{text:"Change password",callback_data:"account_change_password"}],[{text:"Change email",callback_data:"account_change_email"}],[{text:"‹ Back",callback_data:"menu_profile"}]]}});}
async function startPasswordChange(ctx){session.set(String(ctx.from.id),{step:"account_change_password"});return ctx.editMessageText(frame("CHANGE PASSWORD",["Enter your current password:"]));}
async function handlePasswordChange(ctx){const id=String(ctx.from.id),ss=session.get(id);if(ss?.step!=="account_change_password")return;if(!ss.currentPassword){session.update(id,{currentPassword:ctx.message.text});return ctx.reply("Enter your new password (10+ characters, letter and number):");}try{const c=await authentication.signIn(ctx.detUser.email,ss.currentPassword);await authentication.updatePassword(c.idToken,ctx.message.text);session.clear(id);return ctx.reply("Password updated successfully.");}catch(e){session.clear(id);return ctx.reply(`Password not changed: ${e.message}`);}}
async function startEmailChange(ctx){session.set(String(ctx.from.id),{step:"account_change_email"});return ctx.editMessageText(frame("CHANGE EMAIL",["Enter your current password:"]));}
async function handleEmailChange(ctx){const id=String(ctx.from.id),ss=session.get(id);if(ss?.step!=="account_change_email")return;if(!ss.currentPassword){session.update(id,{currentPassword:ctx.message.text});return ctx.reply("Enter your new email address:");}const email=ctx.message.text.trim().toLowerCase();if(!authentication.validEmail(email))return ctx.reply("Enter a valid email address:");try{const c=await authentication.signIn(ctx.detUser.email,ss.currentPassword);const r=await authentication.updateEmail(c.idToken,email);await updateUserDoc(ctx.detUser.id,{email,email_verified:false,updated_at:new Date().toISOString()});ctx.detUser.email=email;session.clear(id);return ctx.reply(`Email updated to ${email}. Verify it using this private Firebase link:\n${r.verificationLink}`);}catch(e){session.clear(id);return ctx.reply(`Email not changed: ${e.message}`);}}

// ── /help ─────────────────────────────────────────────────
async function showHelp(ctx) {
  const lines = [
    "├◆ COMMANDS",
    "│  /start    › Main menu",
    "│  /analyze  › Chart analysis",
    "│  /signals  › Signal feed",
    "│  /history  › Analysis history",
    "│  /profile  › Your profile",
    "│  /referral › Referral program",
    "│  /subscribe› Upgrade plan",
    "│  /support  › Contact support",
    "│  /help     › This message",
    "",
    "├◆ ANALYSIS HOW-TO",
    "│  1. Send /analyze",
    "│  2. Select your pair",
    "│  3. Set risk amount",
    "│  4. Upload 4H chart photo",
    "│  5. Upload 15M chart photo",
    "│  6. Receive AI analysis",
  ];

  const text = frame("❓ HELP", lines);
  if (ctx.callbackQuery) {
    await ctx.editMessageText(text, { reply_markup: backKeyboard("menu_main") });
  } else {
    await ctx.reply(text, { reply_markup: backKeyboard("menu_main") });
  }
}

module.exports = {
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
};
