const {db,Collections}=require('../firebase');
async function expireSignals(now=new Date()) {
 if(!db)return 0;
 const snap=await db.collection(Collections.SIGNALS).where('active','==',true).get(); let count=0;
 for(const doc of snap.docs){const s=doc.data(), expiry=s.expires_at?new Date(s.expires_at):null;if(expiry && !Number.isNaN(expiry.getTime()) && expiry<=now){await doc.ref.update({active:false,status:'EXPIRED',expired_at:now.toISOString(),updated_at:now.toISOString()});count++;}}
 return count;
}
module.exports={expireSignals};
