// Session cache with Firestore persistence. The synchronous cache API is kept
// for compatibility with existing handlers; writes persist asynchronously.
const {db}=require('../../services/firebase');
const store=new Map();
const TTL_MS=30*60*1000;
let initialized=false;
async function init(){
 if(initialized)return; initialized=true;
 if(!db)return;
 try{const snap=await db.collection('bot_sessions').get();const now=Date.now();for(const doc of snap.docs){const value=doc.data();if(value._ts && now-Number(value._ts)<=TTL_MS)store.set(doc.id,value);else doc.ref.delete().catch(()=>{});}}
 catch(e){console.error('Session recovery failed:',e.message);}
}
function get(id){return store.get(String(id))||null;}
function set(id,data){const key=String(id),value={...data,_ts:Date.now()};store.set(key,value);if(db){const safe={...value};delete safe.password;delete safe.currentPassword;db.collection('bot_sessions').doc(key).set(safe).catch(e=>console.error('Session persistence failed:',e.message));}}
function update(id,patch){set(id,{...(get(id)||{}),...patch});}
function clear(id){const key=String(id);store.delete(key);if(db)db.collection('bot_sessions').doc(key).delete().catch(e=>console.error('Session cleanup failed:',e.message));}
function getStep(id){return get(id)?.step||null;}
const interval=setInterval(()=>{const now=Date.now();for(const [key,value] of store.entries()){if(now-Number(value._ts)>TTL_MS)clear(key);}},5*60*1000);if(interval.unref)interval.unref();
module.exports={init,get,set,update,clear,getStep};
