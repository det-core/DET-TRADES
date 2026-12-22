const axios=require('axios');
const config=require('../../config');
async function getCandles(pair, timeframe='15min', limit=100) {
  const url=config.MARKET?.CANDLES_URL, key=config.MARKET?.API_KEY;
  if(!url || !key) throw new Error('Market-data provider is not configured. Set MARKET.CANDLES_URL and MARKET.API_KEY.');
  const res=await axios.get(url,{params:{symbol:pair,interval:timeframe,outputsize:limit,apikey:key},timeout:20000});
  const rows=res.data?.values || res.data?.data || res.data?.candles;
  if(!Array.isArray(rows) || !rows.length) throw new Error('Market provider returned no usable candle data.');
  return rows.map(x=>({time:x.datetime||x.time||x.timestamp,open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close)})).filter(x=>[x.open,x.high,x.low,x.close].every(Number.isFinite));
}
async function getCalendar() {
  const url=config.MARKET?.CALENDAR_URL, key=config.MARKET?.CALENDAR_API_KEY;
  if(!url) throw new Error('Economic-calendar provider is not configured.');
  const res=await axios.get(url,{headers:key?{Authorization:`Bearer ${key}`}:{},timeout:20000});
  return Array.isArray(res.data)?res.data:(res.data?.events||[]);
}
module.exports={getCandles,getCalendar};
