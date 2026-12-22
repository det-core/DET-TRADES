const {db,Collections}=require('../firebase');
async function recordAIUsage(data={}) {
  if(!db) return false;
  try { await db.collection(Collections.AI_USAGE).add({provider:data.provider||'unknown',model:data.model||'unknown',user_id:data.userId?String(data.userId):null,latency_ms:Number(data.latencyMs)||null,input_tokens:Number(data.inputTokens)||null,output_tokens:Number(data.outputTokens)||null,estimated_cost:Number(data.estimatedCost)||null,success:data.success!==false,error:data.error||null,created_at:new Date().toISOString()}); return true; } catch(e) { console.error('AI usage logging failed:',e.message); return false; }
}
module.exports={recordAIUsage};
