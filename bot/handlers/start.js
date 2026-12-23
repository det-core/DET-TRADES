// ============================================================
//  bot/handlers/start.js — /start, Registration & Login
//  DET Trades Telegram Bot | Dark Empire Technologies
// ============================================================

const { db, Collections, getUserDoc, updateUserDoc } = require("../../services/firebase");
const session = require("../services/session");
const { frame, mainMenuKeyboard, planLabel } = require("../utils/helpers");
const { getEffectivePlan } = require("../middleware/guards");
const config = require("../../config");
const authentication = require("../../services/authentication");

// ── /start ────────────────────────────────────────────────
async function handleStart(ctx) {
  const tgId = String(ctx.from.id);

  // Check referral param
  const ref = ctx.message?.text?.split(" ")[1] || null;

  // Check if already registered
  const snap = await db
    .collection(Collections.USERS)
    .where("telegram_id", "==", tgId)
    .limit(1)
    .get();

  if (!snap.empty) {
    const user = { id: snap.docs[0].id, ...snap.docs[0].data() };
    ctx.detUser = user;
    return sendMainMenu(ctx, user);
  }

  // If user is mid-registration, don't wipe their session — resume instead
  const existingSess = session.get(tgId);
  const midRegSteps = ["register_email", "register_password", "register_currency", "register_balance"];
  if (existingSess && midRegSteps.includes(existingSess.step)) {
    const stepMessages = {
      register_email: "You were entering your email. Please type it now:",
      register_currency: ["What currency is your trading account in?", null,
        { reply_markup: { inline_keyboard: [[
          { text: "🇺🇸 USD", callback_data: "reg_currency_USD" },
          { text: "🇳🇬 NGN", callback_data: "reg_currency_NGN" },
        ]] } }
      ],
      register_balance: `You were entering your balance (${existingSess.currency || "USD"}). Type the amount now:`,
    };
    const msg = stepMessages[existingSess.step];
    if (Array.isArray(msg)) {
      return ctx.reply(frame(" ACCOUNT CURRENCY", [msg[0]]), msg[2]);
    }
    return ctx.reply(frame(" RESUME REGISTRATION", [msg]));
  }

  // Store referral in session
  session.set(tgId, { step: "register_name", ref });

  await ctx.reply(
    frame(
      "🕷️ WELCOME TO DET TRADES",
      [
        "Professional Forex Analysis",
        "powered by Dark Empire Technologies.",
        "",
        "Let's create your account.",
        "",
        "What is your full name?",
      ]
    ),
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: " I Already Have an Account", callback_data: "login_prompt" }],
        ],
      },
    }
  );
}

// ── Handle registration text steps ────────────────────────
async function handleRegistrationStep(ctx) {
  const tgId = String(ctx.from.id);
  const sess = session.get(tgId);
  if (!sess) return;

  const text = ctx.message.text.trim();

  if (sess.step === "register_name") {
    if (text.length < 2) {
      return ctx.reply("Name must be at least 2 characters. Try again:");
    }
    session.update(tgId, { step: "register_email", name: text });
    return ctx.reply(
      frame(" REGISTRATION", [
        `Name  › ${text}`,
        "",
        "Now enter your email address:",
      ])
    );
  }

  if (sess.step === "register_email") {
    const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRx.test(text)) {
      return ctx.reply("Invalid email address. Please enter a valid email:");
    }

    // Check if email already in use
    const existing = await db
      .collection(Collections.USERS)
      .where("email", "==", text.toLowerCase())
      .limit(1)
      .get();

    if (!existing.empty) {
      session.set(tgId, { step: "login_password", email: text.toLowerCase() });
      return ctx.reply(frame("ACCOUNT EXISTS", ["An account already uses this email.", "Enter its password to securely link Telegram:"]));
    }
    session.update(tgId, { step: "register_password", email: text.toLowerCase() });
    return ctx.reply(frame("SECURE YOUR ACCOUNT", ["Create a password for your DET Trades account.", "", "Minimum 10 characters, including at least one letter and one number."]));
    return ctx.reply(
      frame("💱 ACCOUNT CURRENCY", [
        "What currency is your trading account in?",
        "",
        "This is used for risk calculations.",
      ]),
      {
        reply_markup: {
          inline_keyboard: [
            [
              { text: "🇺🇸 USD", callback_data: "reg_currency_USD" },
              { text: "🇳🇬 NGN", callback_data: "reg_currency_NGN" },
            ],
          ],
        },
      }
    );
  }

  if (sess.step === "register_password") {
    if (!authentication.validPassword(text)) return ctx.reply("Use at least 10 characters, including a letter and a number:");
    session.update(tgId, { step: "register_currency", password: text });
    return ctx.reply(frame("💱 ACCOUNT CURRENCY", ["What currency is your trading account in?"]), { reply_markup: { inline_keyboard: [[{ text: "🇺🇸 USD", callback_data: "reg_currency_USD" }, { text: "🇳🇬 NGN", callback_data: "reg_currency_NGN" }]] } });
  }
  if (sess.step === "register_balance") {
    const amount = parseFloat(text.replace(/,/g, ""));
    if (isNaN(amount) || amount <= 0) {
      return ctx.reply("Enter a valid amount (numbers only):");
    }
    session.update(tgId, { balance: amount });
    return completeRegistration(ctx, tgId);
  }
}

// ── Currency selected callback ─────────────────────────────
async function handleCurrencySelect(ctx, currency) {
  const tgId = String(ctx.from.id);
  session.update(tgId, { step: "register_balance", currency });

  // Use reply (not editMessageText) — more reliable, user clearly sees next step
  try { await ctx.answerCbQuery(); } catch (_) {}
  await ctx.reply(
    frame("💰 ACCOUNT BALANCE", [
      `Currency   › ${currency}`,
      "",
      "Enter your current account balance:",
      "(e.g. 500 or 150000)",
      "",
      "Used for lot size & risk calculations.",
    ])
  );
}

// ── Complete registration ─────────────────────────────────
async function completeRegistration(ctx, tgId) {
  const sess = session.get(tgId);
  if (!sess) return;

  try {
    const authUser = await authentication.createAccount(sess.email, sess.password, sess.name);
    const userRef = db.collection(Collections.USERS).doc();
    const now = new Date().toISOString();
    const referralCode = "DET" + Math.random().toString(36).slice(2, 8).toUpperCase();

    const userData = {
      telegram_id: tgId,
      telegram_username: ctx.from.username || null,
      name: sess.name,
      email: sess.email,
      auth_uid: authUser.uid,
      email_verified: false,
      role: "user",
      banned: false,
      subscription: { plan: "free", expires_at: null },
      account_currency: sess.currency || "USD",
      account_balance: sess.balance || 0,
      referral_code: referralCode,
      referred_by: sess.ref || null,
      analyses_today: 0,
      analyses_this_week: 0,
      analyses_date: null,
      analyses_week_start: null,
      created_at: now,
      updated_at: now,
    };

    await userRef.set(userData);
    ctx.detUser = { id: userRef.id, ...userData };

    // Process referral reward
    if (sess.ref) await processReferral(sess.ref, userRef.id);

    session.clear(tgId);

    // Notify admin
    await notifyAdminNewUser(ctx, userData);

    await ctx.reply(
      frame(
        "ACCOUNT CREATED",
        [
          `Welcome, ${sess.name}!`,
          "",
          `Plan      › 🆓 Free`,
          `Currency  › ${sess.currency || "USD"}`,
          `Referral  › ${referralCode}`,
          "",
          "You're all set. Use the menu below.",
        ]
      ),
      { reply_markup: mainMenuKeyboard() }
    );
  } catch (err) {
    console.error("Registration error:", err);
    await ctx.reply(
      frame("❌ ERROR", ["Registration failed. Please try again.", "", "/start to retry."])
    );
  }
}

// ── Login (link existing account via email) ───────────────
async function handleLoginPrompt(ctx) {
  session.set(String(ctx.from.id), { step: "login_email" });
  return ctx.editMessageText(frame("LOGIN", ["Enter the email address linked to your DET Trades account:"]));
}
async function handleLoginEmailStep(ctx) {
  const id=String(ctx.from.id), email=ctx.message.text.trim().toLowerCase();
  if(!authentication.validEmail(email))return ctx.reply("Enter a valid email address:");
  const snap=await db.collection(Collections.USERS).where("email","==",email).limit(1).get();
  if(snap.empty)return ctx.reply("No account found with that email. Use /start to register.");
  session.set(id,{step:"login_password",email});
  return ctx.reply(frame("LOGIN",["Enter your DET Trades password.","Use /forgotpassword if you need a reset link."]));
}
async function handleLoginPasswordStep(ctx) {
  const id=String(ctx.from.id), sess=session.get(id);if(sess?.step!=="login_password")return;
  try {const cred=await authentication.signIn(sess.email,ctx.message.text);const snap=await db.collection(Collections.USERS).where("email","==",sess.email).limit(1).get();if(snap.empty)throw Error("Account profile not found.");const doc=snap.docs[0],user={id:doc.id,...doc.data()};await updateUserDoc(user.id,{auth_uid:cred.localId,telegram_id:id,telegram_username:ctx.from.username||null,last_login_at:new Date().toISOString(),updated_at:new Date().toISOString()});ctx.detUser={...user,telegram_id:id};session.clear(id);return ctx.reply(frame("LOGIN SUCCESSFUL",[`Welcome back, ${user.name}!`,`Plan › ${planLabel(getEffectivePlan(user))}`]),{reply_markup:mainMenuKeyboard()});}
  catch(e){return ctx.reply(`${e.message}\nTry again or use /forgotpassword.`);}
}
async function forgotPassword(ctx){session.set(String(ctx.from.id),{step:"forgot_password_email"});return ctx.reply(frame("PASSWORD RECOVERY",["Enter the email address on your account."]));}
async function handleForgotPassword(ctx){const id=String(ctx.from.id),sess=session.get(id);if(sess?.step!=="forgot_password_email")return;const email=ctx.message.text.trim().toLowerCase();if(!authentication.validEmail(email))return ctx.reply("Enter a valid email:");try{const link=await authentication.resetLink(email);session.clear(id);return ctx.reply(frame("PASSWORD RESET",["Open this private Firebase reset link:","",link,"Do not share this link."]));}catch(_){session.clear(id);return ctx.reply("Password recovery is unavailable. Contact support.");}}

// ── Send main menu ────────────────────────────────────────
async function sendMainMenu(ctx, user) {
  const plan = getEffectivePlan(user);
  await ctx.reply(
    frame(
      "🕷️ DET TRADES",
      [
        `Welcome back, ${user.name}`,
        "",
        `Plan  › ${planLabel(plan)}`,
        "",
        "What would you like to do?",
      ]
    ),
    { reply_markup: mainMenuKeyboard() }
  );
}

// ── Process referral ──────────────────────────────────────
async function processReferral(referralCode, newUserId) {
  try {
    const snap = await db
      .collection(Collections.USERS)
      .where("referral_code", "==", referralCode)
      .limit(1)
      .get();
    if (snap.empty) return;

    const referrer = snap.docs[0];
    const refs = (referrer.data().referral_count || 0) + 1;

    await referrer.ref.update({
      referral_count: refs,
      updated_at: new Date().toISOString(),
    });

    await db.collection(Collections.REFERRALS).add({
      referrer_id: referrer.id,
      referred_id: newUserId,
      created_at: new Date().toISOString(),
    });

    // Milestone rewards
    const cfg = config.REFERRAL;
    if (refs === 3 && cfg.MILESTONE_3_REFS) {
      await grantBonusAccess(referrer.id, cfg.MILESTONE_3_REFS);
    } else if (refs === 10 && cfg.MILESTONE_10_REFS) {
      await grantBonusAccess(referrer.id, cfg.MILESTONE_10_REFS);
    }
  } catch (err) {
    console.error("Referral error:", err.message);
  }
}

async function grantBonusAccess(uid, duration) {
  const hoursMap = { "1_week": 168, "1_month": 720 };
  const hours = hoursMap[duration] || 168;
  const expires = new Date(Date.now() + hours * 3600 * 1000).toISOString();

  await updateUserDoc(uid, {
    bonus_access: {
      active: true,
      plan_during_bonus: duration === "1_month" ? "monthly" : "weekly",
      expires_at: expires,
      granted_at: new Date().toISOString(),
    },
    updated_at: new Date().toISOString(),
  });
}

// ── Notify admin of new registration ─────────────────────
async function notifyAdminNewUser(ctx, user) {
  for (const adminId of config.TELEGRAM.ADMIN_IDS) {
    try {
      await ctx.telegram.sendMessage(
        adminId,
        frame(" NEW REGISTRATION", [
          `Name    › ${user.name}`,
          `Email   › ${user.email}`,
          `TG ID   › ${user.telegram_id}`,
          `Ref By  › ${user.referred_by || "?"}`,
        ])
      );
    } catch (_) {}
  }
}

module.exports = {
  handleStart,
  handleRegistrationStep,
  handleCurrencySelect,
  handleLoginPrompt,
  handleLoginEmailStep,
  handleLoginPasswordStep,
  forgotPassword,
  handleForgotPassword,
  sendMainMenu,
};
