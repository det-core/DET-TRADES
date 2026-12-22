// ============================================================
//  Plans & Paystack Payment
//  Dark Empire Technologies
// ============================================================

const axios = require("axios");
const { db, Collections, updateUserDoc, getPlanPricing } = require("../../services/firebase");
const { frame, row, subscribeKeyboard, backKeyboard, planLabel, formatCurrency } = require("../utils/helpers");
const { getEffectivePlan } = require("../middleware/guards");
const config = require("../../config");

const PAYSTACK_BASE = "https://api.paystack.co";
const psHeaders = {
  Authorization: `Bearer ${config.PAYSTACK.SECRET_KEY}`,
  "Content-Type": "application/json",
};

// ── Show plans ────────────────────────────────────────────
async function showPlans(ctx) {
  const customPricing = await getPlanPricing();
  const currentPlan = getEffectivePlan(ctx.detUser);

  const wPrice = customPricing?.weekly?.price || config.PLANS.WEEKLY.price;
  const mPrice = customPricing?.monthly?.price || config.PLANS.MONTHLY.price;

  const lines = [
    row("Current Plan", planLabel(currentPlan)),
    "",
    "├◆ FREE",
    "│  3 analyses/day",
    "│  TP1 only  •  Teaser signals",
    "│  History: last 3",
    "",
    `├◆ WEEKLY ₦${(wPrice / 100).toLocaleString()}`,
    "│  3 analyses/day (15/week)",
    "│  TP1, TP2, TP3  •  AI Reasoning",
    "│  Risk + Lot Calc  •  70% Signals",
    "│  History: last 10",
    "",
    `├◆ MONTHLY ₦${(mPrice / 100).toLocaleString()}`,
    "│  Unlimited analyses",
    "│  Full AI Reasoning + Signals",
    "│  Risk + Lot Calc  •  Support",
    "│  History: last 30",
  ];

  const text = frame("SUBSCRIPTION PLANS", lines);
  const plans = { weekly: { price: wPrice }, monthly: { price: mPrice } };

  if (ctx.callbackQuery) {
    await ctx.editMessageText(text, { reply_markup: subscribeKeyboard(plans) });
  } else {
    await ctx.reply(text, { reply_markup: subscribeKeyboard(plans) });
  }
}

// ── Initiate payment ──────────────────────────────────────
async function initiatePayment(ctx, planId) {
  const user = ctx.detUser;
  const customPricing = await getPlanPricing();

  const planMap = {
    weekly: {
      name: "Weekly Plan",
      price: customPricing?.weekly?.price || config.PLANS.WEEKLY.price,
      plan_code: customPricing?.weekly?.paystack_plan_code || null,
    },
    monthly: {
      name: "Monthly Plan",
      price: customPricing?.monthly?.price || config.PLANS.MONTHLY.price,
      plan_code: customPricing?.monthly?.paystack_plan_code || null,
    },
  };

  const plan = planMap[planId];
  if (!plan) return;

  try {
    const payload = {
      email: user.email,
      amount: plan.price,
      metadata: {
        uid: user.id,
        telegram_id: String(ctx.from.id),
        plan_id: planId,
        name: user.name,
        source: "telegram",
      },
      callback_url: `${config.APP.DOMAIN}/api/subscription/verify`,
    };

    if (plan.plan_code) payload.plan = plan.plan_code;

    const res = await axios.post(`${PAYSTACK_BASE}/transaction/initialize`, payload, {
      headers: psHeaders,
    });

    const { authorization_url, reference } = res.data.data;

    // Save pending transaction
    await db.collection(Collections.TRANSACTIONS).add({
      uid: user.id,
      telegram_id: String(ctx.from.id),
      reference,
      plan_id: planId,
      amount: plan.price,
      status: "pending",
      source: "telegram",
      created_at: new Date().toISOString(),
    });

    const text = frame(`${plan.name.toUpperCase()}`, [
      row("Amount", `₦${(plan.price / 100).toLocaleString()}`),
      row("Email", user.email),
      "",
      "Tap the button below to complete",
      "payment via Paystack.",
      "",
      "Your plan activates automatically",
      "after payment is confirmed.",
    ]);

    await ctx.editMessageText(text, {
      reply_markup: {
        inline_keyboard: [
          [{ text: "Pay Now", url: authorization_url }],
          [{ text: "Verify Payment", callback_data: `verify_${reference}` }],
          [{ text: "‹ Back", callback_data: "menu_subscribe" }],
        ],
      },
    });
  } catch (err) {
    console.error("Paystack init error:", err.message);
    await ctx.editMessageText(
      frame("❌ PAYMENT ERROR", [
        "Could not initialize payment.",
        "Please try again.",
      ]),
      { reply_markup: backKeyboard("menu_subscribe") }
    );
  }
}

// ── Verify payment ────────────────────────────────────────
async function verifyPayment(ctx, reference) {
  try {
    const res = await axios.get(`${PAYSTACK_BASE}/transaction/verify/${reference}`, {
      headers: psHeaders,
    });

    const txData = res.data.data;
    if (txData.status !== "success") {
      await ctx.editMessageText(
        frame("⏳ NOT CONFIRMED", [
          "Payment not confirmed yet.",
          "",
          "Complete payment then tap Verify again.",
        ]),
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: "🔄 Check Again", callback_data: `verify_${reference}` }],
              [{ text: "‹ Back", callback_data: "menu_subscribe" }],
            ],
          },
        }
      );
      return;
    }

    const meta = txData.metadata;
    const planId = meta.plan_id;
    const uid = meta.uid;

    // Activate plan
    const durationMap = { weekly: 7, monthly: 30 };
    const days = durationMap[planId] || 7;
    const expires = new Date(Date.now() + days * 24 * 3600 * 1000).toISOString();

    await updateUserDoc(uid, {
      subscription: {
        plan: planId,
        expires_at: expires,
        activated_at: new Date().toISOString(),
        reference,
      },
      updated_at: new Date().toISOString(),
    });

    // Update transaction record
    const snap = await db
      .collection(Collections.TRANSACTIONS)
      .where("reference", "==", reference)
      .limit(1)
      .get();
    if (!snap.empty) {
      await snap.docs[0].ref.update({ status: "success", verified_at: new Date().toISOString() });
    }

    await ctx.editMessageText(
      frame("PAYMENT CONFIRMED", [
        row("Plan", planLabel(planId)),
        row("Expires", new Date(expires).toLocaleDateString("en-GB")),
        "",
        "Your plan is now active.",
        "Enjoy full access! 🕷️",
      ]),
      { reply_markup: { inline_keyboard: [[{ text: "🏠 Main Menu", callback_data: "menu_main" }]] } }
    );

    // Notify admins
    for (const adminId of config.TELEGRAM.ADMIN_IDS) {
      try {
        await ctx.telegram.sendMessage(
          adminId,
          frame("NEW PAYMENT", [
            row("User", meta.name || uid),
            row("Plan", planLabel(planId)),
            row("Amount", `₦${(txData.amount / 100).toLocaleString()}`),
            row("Ref", reference),
          ])
        );
      } catch (_) {}
    }
  } catch (err) {
    console.error("Verify error:", err.message);
    await ctx.reply(
      frame("❌ VERIFY FAILED", ["Could not verify payment.", "Try again or contact support."])
    );
  }
}

module.exports = { showPlans, initiatePayment, verifyPayment };
