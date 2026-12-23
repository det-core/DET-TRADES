// DET TRADES — multi-timeframe chart analysis engine
const axios = require("axios");
const fs = require("fs");
const config = require("../config");
const { recordAIUsage } = require("./monitoring/aiUsage");
const { validateAnalysis } = require("./ai/responseValidator");
const { scoreConfluence } = require("./ai/confluenceEngine");
const { buildAnnotationManifest } = require("./ai/chartAnnotator");

const TIMEFRAMES = ["1D", "4H", "1H", "15M"];
function buildPrompt(pair, riskAmount, accountBalance, accountCurrency, plan) {
  const currency = accountCurrency || "USD";
  const risk = riskAmount ? `Risk amount: ${currency} ${riskAmount}. Account balance: ${accountBalance || "not supplied"}. Do not invent pip value or lot size.` : "No risk amount supplied; do not invent position size.";
  return `You are DET Trades' educational forex chart analyst. Analyze FOUR supplied chart images for ${pair.toUpperCase()}. Their order is DAILY (1D), 4-HOUR (4H), 1-HOUR (1H), and 15-MINUTE (15M). Do not confuse their order. Use 1D for broad directional context, 4H for major structure and dealing range, 1H for setup development, and 15M for entry confirmation. Apply SMC/ICT concepts only when visibly supported: BOS, CHoCH, FVG, order blocks, liquidity pools/sweeps, displacement, premium/discount. Identify agreement or conflict across timeframes. Never claim to see unavailable data, invent news, or force a trade. If evidence is mixed/weak, set bias NEUTRAL and entry/SL/TP values to null. ${risk}

Return ONLY one complete JSON object (no markdown, no commentary), using this exact compact schema:
{"pair":"${pair.toUpperCase()}","bias":"BULLISH|BEARISH|NEUTRAL","bias_strength":"STRONG|MODERATE|WEAK","entry":{"from":null,"to":null,"description":""},"sl":{"price":null,"pips":null},"tp1":{"price":null,"pips":null,"rr":""},"tp2":{"price":null,"pips":null,"rr":""},"tp3":{"price":null,"pips":null,"rr":""},"session":"LONDON|NEW_YORK|ASIAN|OVERLAP|UNKNOWN","confidence":0,"warning":"Educational analysis; not a guaranteed outcome.","reasoning":{"1d":"","4h":"","1h":"","15m":"","alignment":"","invalidation":""},"smc":{"bos":"","choch":"","fvg":"","order_block":"","liquidity":"","displacement":"","premium_discount":""},"observations":[],"annotations":[],"confluence_factors":{"htf_alignment":null,"structure":null,"liquidity":null,"fvg_order_block":null,"displacement":null,"session":null,"news":null}}
Keep strings concise. No markdown. Include a setup only if entry, invalidation and targets are coherent. Use null for unknown numeric values.`;
}
function imageContent(path, label, anthropic=false) {
  const data=fs.readFileSync(path).toString("base64");
  return anthropic
    ? [{type:"image",source:{type:"base64",media_type:"image/jpeg",data}},{type:"text",text:`${label} timeframe chart.`}]
    : [{type:"image_url",image_url:{url:`data:image/jpeg;base64,${data}`}},{type:"text",text:`${label} timeframe chart.`}];
}
async function callOpenRouter(prompt, images, model) {
  const content=[];
  for (const [tf,p] of images) content.push(...imageContent(p,tf));
  content.push({type:"text",text:prompt});
  const res=await axios.post("https://openrouter.ai/api/v1/chat/completions",{
    model:model||config.AI.OPENROUTER_MODEL||"anthropic/claude-sonnet-4-5",
    max_tokens:4200,
    response_format:{type:"json_object"},
    messages:[{role:"user",content}]
  },{headers:{Authorization:`Bearer ${config.AI.OPENROUTER_APIKEY}`,"HTTP-Referer":config.APP.DOMAIN,"X-Title":"DET Trades","Content-Type":"application/json"},timeout:90000});
  const choice=res.data?.choices?.[0];
  if (!choice?.message?.content) throw new Error("AI provider returned an empty response");
  if (choice.finish_reason==="length") throw new Error("AI response was truncated by the token limit");
  return choice.message.content;
}
async function callAnthropic(prompt, images) {
  if (!config.AI.ANTHROPIC_API_KEY || config.AI.ANTHROPIC_API_KEY.startsWith("YOUR_")) throw new Error("Anthropic key not configured");
  const content=[];
  for (const [tf,p] of images) content.push(...imageContent(p,tf,true));
  content.push({type:"text",text:prompt});
  const res=await axios.post("https://api.anthropic.com/v1/messages",{model:config.AI.ANTHROPIC_MODEL||"claude-sonnet-4-20250514",max_tokens:4200,messages:[{role:"user",content}]},{headers:{"x-api-key":config.AI.ANTHROPIC_API_KEY,"anthropic-version":"2023-06-01","Content-Type":"application/json"},timeout:90000});
  if (res.data?.stop_reason==="max_tokens") throw new Error("Anthropic response was truncated");
  return res.data?.content?.find(x=>x.type==="text")?.text||"";
}
function parseResponse(raw) {
  if (typeof raw!=="string" || !raw.trim()) throw new Error("AI returned an empty response");
  let s=raw.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/i,"").trim();
  const start=s.indexOf("{");
  if(start<0) throw new Error("AI response did not contain a JSON object");
  // Find the matching closing brace, respecting quoted strings and escapes.
  let depth=0, quoted=false, escaped=false, end=-1;
  for(let i=start;i<s.length;i++){
    const c=s[i];
    if(quoted){if(escaped) escaped=false; else if(c==="\\") escaped=true; else if(c==='"') quoted=false; continue;}
    if(c==='"'){quoted=true;continue;} if(c==="{") depth++; if(c==="}" && --depth===0){end=i;break;}
  }
  if(end<0) throw new Error("AI response was incomplete/truncated; retry the analysis");
  try{return JSON.parse(s.slice(start,end+1));}catch(_){throw new Error("AI returned malformed JSON; retry the analysis");}
}
async function analyzeChart({pair,imageDailyPath,image4hPath,image1hPath,image15mPath,riskAmount,accountBalance,accountCurrency,plan}) {
  const images=[["DAILY (1D)",imageDailyPath],["4H",image4hPath],["1H",image1hPath],["15M",image15mPath]];
  for(const [tf,p] of images) if(!p||!fs.existsSync(p)) throw new Error(`Missing ${tf} chart image. Please upload all four timeframes.`);
  const startedAt=Date.now();
  const prompt=buildPrompt(pair,riskAmount,accountBalance,accountCurrency,plan);
  const attempts=[
    {provider:"openrouter_primary",model:config.AI.OPENROUTER_MODEL||"anthropic/claude-sonnet-4-5",run:callOpenRouter},
    {provider:"openrouter_fallback",model:config.AI.OPENROUTER_FALLBACK_MODEL||"openai/gpt-4o",run:callOpenRouter}
  ];
  if(config.AI.ANTHROPIC_API_KEY && !config.AI.ANTHROPIC_API_KEY.startsWith("YOUR_")) {
    attempts.push({provider:"anthropic",model:config.AI.ANTHROPIC_MODEL,run:async(p,imgs)=>callAnthropic(p,imgs)});
  }
  let parsed, provider, model, lastError;
  for(const attempt of attempts) {
    try {
      const raw=await attempt.run(prompt,images,attempt.model);
      parsed=parseResponse(raw);
      provider=attempt.provider;
      model=attempt.model;
      break;
    } catch(err) {
      lastError=err;
      console.warn(`AI attempt ${attempt.provider} failed: ${err.message}`);
    }
  }
  if(!parsed) {
    await recordAIUsage({provider:"ai_fallback_chain",model:"multiple",latencyMs:Date.now()-startedAt,success:false,error:lastError?.message});
    throw new Error(lastError?.message || "All configured AI providers failed to return valid analysis.");
  }
  const normalized={
    ...parsed,
    entry_zone:parsed.entry_zone||parsed.entry,
    stop_loss:parsed.stop_loss||parsed.sl,
    confidence_score:parsed.confidence_score??parsed.confidence??0
  };
  const validated=validateAnalysis(normalized);
  await recordAIUsage({provider,model,latencyMs:Date.now()-startedAt,success:true});
  return {
    ...validated,
    pair:validated.pair||pair,
    entry_zone:normalized.entry_zone||null,
    stop_loss:normalized.stop_loss||null,
    market_session:parsed.market_session||parsed.session||"UNKNOWN",
    confidence_score:Number(parsed.confidence_score??parsed.confidence??0),
    risk_warning:parsed.risk_warning||parsed.warning||"Educational analysis only; protect your capital.",
    tp1:parsed.tp1?{...parsed.tp1,rr_ratio:parsed.tp1.rr_ratio||parsed.tp1.rr}:null,
    tp2:parsed.tp2?{...parsed.tp2,rr_ratio:parsed.tp2.rr_ratio||parsed.tp2.rr}:null,
    tp3:parsed.tp3?{...parsed.tp3,rr_ratio:parsed.tp3.rr_ratio||parsed.tp3.rr}:null,
    provider,
    confluence:parsed.confluence||scoreConfluence(parsed.confluence_factors||{}),
    annotation_manifest:buildAnnotationManifest(parsed.annotations||[]),
    analyzed_at:new Date().toISOString()
  };
}
module.exports={analyzeChart,parseResponse,buildPrompt};
