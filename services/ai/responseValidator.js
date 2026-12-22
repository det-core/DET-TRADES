function validateAnalysis(result) {
  if(!result || typeof result!=='object' || Array.isArray(result)) throw new Error('AI analysis must be a JSON object.');
  const bias=String(result.bias||'').toUpperCase();
  if(!['BULLISH','BEARISH','NEUTRAL'].includes(bias)) throw new Error('AI analysis returned an invalid market bias.');
  const confidence=Number(result.confidence_score ?? result.confidence ?? 0);
  if(!Number.isFinite(confidence)||confidence<0||confidence>100) throw new Error('AI confidence must be between 0 and 100.');
  return {...result,bias,confidence_score:confidence,confluence:result.confluence&&typeof result.confluence==='object'?result.confluence:null,observations:Array.isArray(result.observations)?result.observations:[]};
}
module.exports={validateAnalysis};
