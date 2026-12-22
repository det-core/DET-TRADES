const {getCandles}=require('./provider');
function scanCandles(candles) {
  if(candles.length<20) return {status:'INSUFFICIENT_DATA',observations:[]};
  const recent=candles.slice(-20), last=recent.at(-1), prior=recent.slice(0,-1);
  const high=Math.max(...prior.map(x=>x.high)), low=Math.min(...prior.map(x=>x.low));
  const range=high-low, observations=[];
  if(last.close>high) observations.push('Close above recent 19-candle high');
  if(last.close<low) observations.push('Close below recent 19-candle low');
  if(range>0 && Math.abs(last.close-last.open)>range*0.35) observations.push('Large candle body relative to recent range');
  if(!observations.length) observations.push('No defined breakout condition in latest candle');
  return {status:'DATA_ANALYSIS',latest:last,range_high:high,range_low:low,observations,disclaimer:'Mechanical observations only; not a trade recommendation.'};
}
async function scanPair(pair, timeframe) { const candles=await getCandles(pair,timeframe,100); return {pair,timeframe,...scanCandles(candles)}; }
module.exports={scanCandles,scanPair};
