// ============================================================
//  services/aiAnalysis.js — Chart Analysis Engine (Updated)
//  Primary: OpenRouter (Claude sonnet)
//  Fallback: OpenRouter (GPT-4o)
//  Final fallback: Anthropic direct (when key available)
//  Token-optimized — ~800 tokens per request
//  DET Trades | Dark Empire Technologies
// ============================================================

const axios = require("axios");
const fs = require("fs");
const config = require("../config");
const { recordAIUsage } = require("./monitoring/aiUsage");
const { validateAnalysis } = require("./ai/responseValidator");
const { scoreConfluence } = require("./ai/confluenceEngine");
const { buildAnnotationManifest } = require("./ai/chartAnnotator");

// ── Build lean prompt (~200 tokens system, ~150 user) ────
function buildPrompt(pair, riskAmount, accountBalance, accountCurrency, plan) {
  const isPremium = plan === "weekly" || plan === "monthly";
  const isMonthly = plan === "monthly";
  const currency = accountCurrency || "USD";

  const riskInfo = riskAmount && accountBalance
    ? `\nAccount: ${currency} ${accountBalance} | Risk amount: ${currency} ${riskAmount}\nCalculate lot size from SL pip distance.`
    : riskAmount
    ? `\nRisk amount: ${currency} ${riskAmount}. No balance provided — note lot size as estimated.`
    : "";

  const tpFields = isPremium
    ? `"tp2":{"price":0,"pips":0,"rr":"1:0"},"tp3":{"price":0,"pips":0,"rr":"1:0"},`
    : "";
  const slExtra = isPremium ? `,"lot":0.00,"risk_amt":0.00` : "";
  const reasoning = isMonthly
    ? `"reasoning":{"4h":"string","15m":"string","key_levels":[""],"invalidation":"string"},`
    : "";

  return `Expert forex market analyst for DET Trades. Analyze the supplied 4H and 15M charts for ${pair.toUpperCase()}. Apply SMC and ICT concepts: BOS, CHoCH, FVG, order blocks, liquidity pools, equal highs/lows, liquidity sweeps, displacement, premium/discount, and session context. Clearly distinguish visible observations from uncertain interpretations. Do not invent prices, news, or unseen timeframe data. If evidence is insufficient, return NEUTRAL and explain why.${riskInfo}

Reply ONLY valid JSON, no markdown:
{"pair":"${pair.toUpperCase()}","bias":"BULLISH|BEARISH|NEUTRAL","bias_strength":"STRONG|MODERATE|WEAK","entry":{"from":0,"to":0},"sl":{"price":0,"pips":0${slExtra}},"tp1":{"price":0,"pips":0,"rr":"1:0"},${tpFields}${reasoning}"session":"LONDON|NEW_YORK|ASIAN|OVERLAP","confidence":0,"warning":"brief disclaimer","smc":{"bos":"string","choch":"string","fvg":"string","order_block":"string","liquidity":"string","displacement":"string","premium_discount":"string"},"ict":{"liquidity_sweep":"string","session_context":"string"},"observations":[],"annotations":[],"confluence_factors":{"htf_alignment":null,"structure":null,"liquidity":null,"fvg_order_block":null,"displacement":null,"session":null,"news":null}}

Use price action, BOS, CHoCH, FVG, order blocks. Only provide setup with genuine confluence.`;
}

// ── base64 helper ─────────────────────────────────────────
function toBase64(filePath) {
  return fs.readFileSync(filePath).toString("base64");
}

// ── OpenRouter call (primary) ─────────────────────────────
async function callOpenRouter(prompt, img4h, img15m, model) {
  const b4h = toBase64(img4h);
  const b15m = toBase64(img15m);
  const useModel = model || config.AI.OPENROUTER_MODEL || "anthropic/claude-sonnet-4-5";

  const res = await axios.post(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      model: useModel,
      max_tokens: 800,
      messages: [
        {
          role: "user",
          content: [
            { type: "image_url", image_url: { url: `data:image/jpeg;base64,${b4h}` } },
            { type: "text", text: "4H chart." },
            { type: "image_url", image_url: { url: `data:image/jpeg;base64,${b15m}` } },
            { type: "text", text: "15M chart." },
            { type: "text", text: prompt },
          ],
        },
      ],
    },
    {
      headers: {
        Authorization: `Bearer ${config.AI.OPENROUTER_APIKEY}`,
        "HTTP-Referer": config.APP.DOMAIN,
        "X-Title": "DET Trades",
        "Content-Type": "application/json",
      },
      timeout: 60000,
    }
  );

  return res.data.choices[0].message.content;
}

// ── Anthropic direct call (fallback when key set) ─────────
async function callAnthropic(prompt, img4h, img15m) {
  if (!config.AI.ANTHROPIC_API_KEY || config.AI.ANTHROPIC_API_KEY === "YOUR_ANTHROPIC_API_KEY") {
    throw new Error("Anthropic key not set");
  }

  const b4h = toBase64(img4h);
  const b15m = toBase64(img15m);

  const res = await axios.post(
    "https://api.anthropic.com/v1/messages",
    {
      model: config.AI.ANTHROPIC_MODEL || "claude-sonnet-4-20250514",
      max_tokens: 800,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: b4h } },
            { type: "text", text: "4H chart." },
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: b15m } },
            { type: "text", text: "15M chart." },
            { type: "text", text: prompt },
          ],
        },
      ],
    },
    {
      headers: {
        "x-api-key": config.AI.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      timeout: 60000,
    }
  );

  return res.data.content[0].text;
}

// ── Parse JSON response ───────────────────────────────────
function parseResponse(raw) {
  try {
    // Strip markdown fences
    let cleaned = raw.replace(/```json|```/g, "").trim();

    // Extract JSON object if there's surrounding text
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (jsonMatch) cleaned = jsonMatch[0];

    return JSON.parse(cleaned);
  } catch (e) {
    // Log raw for debugging
    console.error("AI raw response that failed parse:", raw?.slice(0, 500));
    throw new Error("AI returned invalid JSON. Please retry.");
  }
}

// ── Main export ───────────────────────────────────────────
// Accepts both old signature (image paths) and new (risk by amount)
async function analyzeChart({ pair, image4hPath, image15mPath, riskAmount, accountBalance, accountCurrency, plan }) {
  const startedAt = Date.now();
  const prompt = buildPrompt(pair, riskAmount, accountBalance, accountCurrency, plan);
  let raw = null;
  let provider = "openrouter_claude";

  // Primary: OpenRouter with Claude
  try {
    raw = await callOpenRouter(prompt, image4hPath, image15mPath, config.AI.OPENROUTER_MODEL);
    console.log(`✅ Analysis via OpenRouter/Claude for ${pair}`);
  } catch (e1) {
    console.warn(`⚠️ OpenRouter/Claude failed: ${e1.message} — trying GPT-4o`);
    provider = "openrouter_gpt4o";

    // Fallback 1: OpenRouter GPT-4o
    try {
      raw = await callOpenRouter(prompt, image4hPath, image15mPath, config.AI.OPENROUTER_FALLBACK_MODEL || "openai/gpt-4o");
      console.log(`✅ Analysis via OpenRouter/GPT-4o for ${pair}`);
    } catch (e2) {
      console.warn(`⚠️ OpenRouter/GPT-4o failed: ${e2.message} — trying Anthropic direct`);
      provider = "anthropic";

      // Fallback 2: Anthropic direct
      try {
        raw = await callAnthropic(prompt, image4hPath, image15mPath);
        console.log(`✅ Analysis via Anthropic direct for ${pair}`);
      } catch (e3) {
        throw new Error("All AI providers failed. Try again in a moment.");
      }
    }
  }

  const raw_result = parseResponse(raw);
  const validated = validateAnalysis({
    ...raw_result,
    entry_zone: raw_result.entry_zone || raw_result.entry,
    stop_loss: raw_result.stop_loss || raw_result.sl,
    confidence_score: raw_result.confidence_score ?? raw_result.confidence ?? 0,
  });
  await recordAIUsage({ provider, model: provider === "openrouter_gpt4o" ? config.AI.OPENROUTER_FALLBACK_MODEL : config.AI.OPENROUTER_MODEL, latencyMs: Date.now() - startedAt, success: true });

  // ── Normalize AI field names to bot-expected names ──────
  const result = {
    ...validated,
    // AI returns "entry" → bot reads "entry_zone"
    entry_zone: raw_result.entry_zone || raw_result.entry || null,
    // AI returns "sl" → bot reads "stop_loss"
    stop_loss: raw_result.stop_loss || raw_result.sl || null,
    // AI returns "session" → bot reads "market_session"
    market_session: raw_result.market_session || raw_result.session || null,
    // AI returns "confidence" → bot reads "confidence_score"
    confidence_score: raw_result.confidence_score || raw_result.confidence || 0,
    // AI returns "warning" → bot reads "risk_warning"
    risk_warning: raw_result.risk_warning || raw_result.warning || "Trade at your own risk.",
    // TP rr: AI returns "rr" key inside tp objects → bot reads "rr_ratio"
    tp1: raw_result.tp1 ? { ...raw_result.tp1, rr_ratio: raw_result.tp1.rr_ratio || raw_result.tp1.rr } : null,
    tp2: raw_result.tp2 ? { ...raw_result.tp2, rr_ratio: raw_result.tp2.rr_ratio || raw_result.tp2.rr } : null,
    tp3: raw_result.tp3 ? { ...raw_result.tp3, rr_ratio: raw_result.tp3.rr_ratio || raw_result.tp3.rr } : null,
    provider,
    confluence: raw_result.confluence || scoreConfluence(raw_result.confluence_factors || {}),
    annotation_manifest: buildAnnotationManifest(raw_result.annotations || []),
    analyzed_at: new Date().toISOString(),
  };

  return result;
}

module.exports = { analyzeChart };
