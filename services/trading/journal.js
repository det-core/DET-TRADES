const { db, Collections } = require('../firebase');
function requireDb() { if (!db) throw new Error('Firebase is not configured. Set service-account credentials first.'); }
async function addTrade(uid, trade) {
  requireDb();
  const doc = await db.collection(Collections.TRADE_JOURNAL).add({ user_id:String(uid), pair:String(trade.pair).toUpperCase(), direction:trade.direction, entry:Number(trade.entry), stop_loss:trade.stop_loss == null ? null : Number(trade.stop_loss), take_profit:trade.take_profit == null ? null : Number(trade.take_profit), status:'OPEN', outcome:null, notes:String(trade.notes || ''), created_at:new Date().toISOString(), updated_at:new Date().toISOString() });
  return doc.id;
}
async function listTrades(uid, limit=20) {
  requireDb();
  const snap = await db.collection(Collections.TRADE_JOURNAL).where('user_id','==',String(uid)).limit(Math.min(Number(limit)||20,50)).get();
  return snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
}
async function closeTrade(uid, id, outcome, notes='') {
  requireDb();
  if (!['WIN','LOSS','BREAKEVEN'].includes(String(outcome).toUpperCase())) throw new Error('Outcome must be WIN, LOSS or BREAKEVEN.');
  const ref=db.collection(Collections.TRADE_JOURNAL).doc(id), snap=await ref.get();
  if (!snap.exists || snap.data().user_id !== String(uid)) throw new Error('Trade not found.');
  await ref.update({status:'CLOSED',outcome:String(outcome).toUpperCase(),close_notes:String(notes),closed_at:new Date().toISOString(),updated_at:new Date().toISOString()});
}
async function report(uid) {
  const trades=await listTrades(uid,50), closed=trades.filter(t=>t.status==='CLOSED');
  const wins=closed.filter(t=>t.outcome==='WIN').length, losses=closed.filter(t=>t.outcome==='LOSS').length, be=closed.filter(t=>t.outcome==='BREAKEVEN').length;
  return {total:trades.length,closed:closed.length,wins,losses,breakeven:be,winRate:closed.length?wins/closed.length*100:0,open:trades.length-closed.length};
}
module.exports={addTrade,listTrades,closeTrade,report};
