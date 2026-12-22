const {db,Collections}=require('../firebase');
async function recordAdminAction(adminId,action,details={}) { if(!db)return false; await db.collection(Collections.ADMIN_AUDIT_LOGS).add({admin_id:String(adminId),action:String(action),details,created_at:new Date().toISOString()}); return true; }
module.exports={recordAdminAction};
