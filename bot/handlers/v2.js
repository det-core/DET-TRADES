const calc=require('../../services/trading/calculator');
const journal=require('../../services/trading/journal');
const scanner=require('../../services/market/scanner');
const market=require('../../services/market/provider');
const {getHealth}=require('../../services/monitoring/health');
const {db,Collections}=require('../../services/firebase');
const {recordAdminAction}=require('../../services/monitoring/auditLog');
const config=require('../../config');

async function calculator(ctx){
 const args=(ctx.message?.text||'').trim().split(/\s+/).slice(1);
 const mode=(args.shift()||'help').toLowerCase();
 try{
  if(mode==='pip' && args.length>=3){const [pair,entry,exit]=args;return ctx.reply(`DET PIP CALCULATOR\n${pair.toUpperCase()}: ${calc.pipDistance(pair,entry,exit).toFixed(1)} pips\n\nEstimate; confirm instrument specifications with your broker.`);}
  if(mode==='rr' && args.length>=3){const r=calc.riskReward(...args.slice(0,3));return ctx.reply(`DET RISK / REWARD\nRisk distance: ${r.riskDistance}\nReward distance: ${r.rewardDistance}\nRatio: ${r.label}`);}
  if(mode==='size' && args.length>=5){const r=calc.positionSize({balance:args[0],riskPercent:args[1],pair:args[2],stopPips:args[3],pipValuePerLot:args[4]});return ctx.reply(`DET POSITION SIZE ESTIMATE\nPair: ${r.pair}\nRisk amount: ${r.riskAmount.toFixed(2)} ${r.accountCurrency}\nEstimated lots: ${r.lots.toFixed(3)}\n\n${r.note}`);}
  return ctx.reply('DET CALCULATOR\n\nCommands:\n/calculator pip EURUSD 1.0850 1.0900\n/calculator rr 1.0850 1.0820 1.0910\n/calculator size 1000 1 EURUSD 30 10\n\nPosition sizing requires pip value per standard lot in your account currency.');
 }catch(e){return ctx.reply(`Calculator error: ${e.message}`);}
}
async function journalCommand(ctx){
 const a=(ctx.message?.text||'').trim().split(/\s+/).slice(1), mode=(a.shift()||'list').toLowerCase(), uid=ctx.from.id;
 try{
  if(mode==='add' && a.length>=4){const id=await journal.addTrade(uid,{pair:a[0],direction:a[1].toUpperCase(),entry:a[2],stop_loss:a[3],take_profit:a[4]});return ctx.reply(`Trade journal entry created.\nID: ${id}`);}
  if(mode==='close' && a.length>=2){await journal.closeTrade(uid,a[0],a[1],a.slice(2).join(' '));return ctx.reply('Trade record closed and saved.');}
  const rows=await journal.listTrades(uid,15);
  if(!rows.length)return ctx.reply('Your journal is empty.\nAdd: /journal add EURUSD BUY 1.0850 1.0820 1.0910');
  const lines=rows.map(t=>`${t.id}\n${t.pair} ${t.direction} | ${t.status}${t.outcome?` | ${t.outcome}`:''}\nEntry: ${t.entry} | SL: ${t.stop_loss??'—'} | TP: ${t.take_profit??'—'}`);
  return ctx.reply(`DET TRADE JOURNAL\n\n${lines.join('\n\n')}\n\nClose: /journal close ID WIN|LOSS|BREAKEVEN`);
 }catch(e){return ctx.reply(`Journal error: ${e.message}`);}
}
async function reportCommand(ctx){try{const r=await journal.report(ctx.from.id);return ctx.reply(`DET PERFORMANCE REPORT\n\nRecorded trades: ${r.total}\nClosed: ${r.closed}\nOpen: ${r.open}\nWins: ${r.wins}\nLosses: ${r.losses}\nBreakeven: ${r.breakeven}\nWin rate: ${r.winRate.toFixed(1)}%\n\nBased on records entered into your journal only.`);}catch(e){return ctx.reply(`Report unavailable: ${e.message}`);}}
async function scanCommand(ctx){const a=(ctx.message?.text||'').trim().split(/\s+/).slice(1);if(!a[0])return ctx.reply('Usage: /scan EURUSD [15min|1h|4h]');try{const r=await scanner.scanPair(a[0],a[1]||'15min');return ctx.reply(`DET MARKET SCANNER\n${r.pair} · ${r.timeframe}\nStatus: ${r.status}\n${(r.observations||[]).map(x=>'• '+x).join('\n')}\n\n${r.disclaimer||''}`);}catch(e){return ctx.reply(`Scanner unavailable: ${e.message}`);}}
async function newsCommand(ctx){try{const events=await market.getCalendar();const upcoming=events.slice(0,8).map(e=>`${e.datetime||e.date||'Time unavailable'} · ${e.currency||e.country||''} · ${e.title||e.event||'Economic event'} · ${e.impact||'Impact unspecified'}`);return ctx.reply(`DET ECONOMIC CALENDAR\n\n${upcoming.join('\n')||'No events returned.'}\n\nProvider data must be verified; times depend on provider timezone.`);}catch(e){return ctx.reply(`Economic calendar unavailable: ${e.message}`);}}
async function marketWatchCommand(ctx){const pairs=config.MARKET?.WATCHLIST||[];if(!pairs.length)return ctx.reply('Configure MARKET.WATCHLIST in config.js.');const out=[];for(const pair of pairs.slice(0,10)){try{const r=await scanner.scanPair(pair,'15min');out.push(`${pair}: ${r.status} — ${(r.observations||[]).join('; ')}`);}catch(e){out.push(`${pair}: provider unavailable`);}}return ctx.reply(`DET MARKET WATCHLIST\n\n${out.join('\n')}\n\nMechanical observations only; not a trade signal.`);}
async function academyCommand(ctx){return ctx.reply('DET FOREX ACADEMY\n\nLearning topics:\n1. Market structure — BOS and CHoCH\n2. Liquidity\n3. Fair Value Gaps\n4. Order blocks\n5. Premium and discount\n6. Risk management\n\nFull lesson content and quiz progress are not yet implemented.');}
async function healthCommand(ctx){const h=await getHealth();await recordAdminAction(ctx.from.id,'view_system_health');return ctx.reply('DET SYSTEM HEALTH\n\n'+Object.entries(h).map(([k,v])=>`${k}: ${v}`).join('\n'));}
async function aiUsageCommand(ctx){if(!db)return ctx.reply('Firebase is not configured.');try{const snap=await db.collection(Collections.AI_USAGE).limit(100).get();const docs=snap.docs.map(d=>d.data());const total=docs.length,ok=docs.filter(x=>x.success).length,cost=docs.reduce((n,x)=>n+(Number(x.estimated_cost)||0),0);await recordAdminAction(ctx.from.id,'view_ai_usage');return ctx.reply(`DET AI USAGE\n\nRecorded requests: ${total}\nSuccessful: ${ok}\nFailed: ${total-ok}\nEstimated recorded cost: ${cost.toFixed(4)}\n\nLatest 100 records; not a complete lifetime total.`);}catch(e){return ctx.reply(`AI usage unavailable: ${e.message}`);}}

async function analyticsCommand(ctx){
 if(!db)return ctx.reply('Firebase is not configured.');
 try{
  const [users,signals,transactions]=await Promise.all([db.collection(Collections.USERS).get(),db.collection(Collections.SIGNALS).get(),db.collection(Collections.TRANSACTIONS).limit(500).get()]);
  const verified=transactions.docs.map(d=>d.data()).filter(t=>['success','successful','verified','paid'].includes(String(t.status||'').toLowerCase()));
  const revenue=verified.reduce((n,t)=>n+(Number(t.amount)||0),0);
  const activeSignals=signals.docs.filter(d=>d.data().active===true).length;
  await recordAdminAction(ctx.from.id,'view_advanced_analytics');
  return ctx.reply(`DET ADVANCED ANALYTICS\n\nUsers: ${users.size}\nSignals: ${signals.size}\nActive signals: ${activeSignals}\nVerified transaction records (latest 500): ${verified.length}\nRecorded transaction amount: ${revenue.toLocaleString()}\n\nRevenue is shown in stored transaction units; verify currency and schema before accounting use.`);
 }catch(e){return ctx.reply(`Analytics unavailable: ${e.message}`);}
}
async function signalStatsCommand(ctx){
 if(!db)return ctx.reply('Firebase is not configured.');
 try{const snap=await db.collection(Collections.SIGNALS).get();const rows=snap.docs.map(d=>d.data());const count=k=>rows.filter(x=>String(x.status||'').toUpperCase()===k).length;await recordAdminAction(ctx.from.id,'view_signal_statistics');return ctx.reply(`DET SIGNAL STATISTICS\n\nTotal: ${rows.length}\nActive: ${rows.filter(x=>x.active===true).length}\nExpired: ${count('EXPIRED')}\nTP1 reached: ${count('TP1_REACHED')}\nTP2 reached: ${count('TP2_REACHED')}\nTP3 reached: ${count('TP3_REACHED')}\nSL reached: ${count('SL_REACHED')}\nCancelled: ${count('CANCELLED')}\n\nStatistics reflect stored signal statuses.`);}catch(e){return ctx.reply(`Signal statistics unavailable: ${e.message}`);}
}

module.exports={calculator,journalCommand,reportCommand,scanCommand,newsCommand,marketWatchCommand,academyCommand,healthCommand,aiUsageCommand,analyticsCommand,signalStatsCommand};
