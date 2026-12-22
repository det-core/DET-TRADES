const {expireSignals}=require('../signals/expiryManager');
let timer=null;
function startScheduler(){if(timer)return;timer=setInterval(()=>expireSignals().catch(e=>console.error('Signal expiry job:',e.message)),60*1000);if(timer.unref)timer.unref();}
module.exports={startScheduler};
