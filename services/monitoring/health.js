const {db}=require('../firebase');
const axios=require('axios');
const config=require('../../config');
async function getHealth() {
 const out={firebase:db?'configured':'not_configured',openrouter:config.AI.OPENROUTER_APIKEY && !String(config.AI.OPENROUTER_APIKEY).startsWith('YOUR_')?'configured':'not_configured',anthropic:config.AI.ANTHROPIC_API_KEY && !String(config.AI.ANTHROPIC_API_KEY).startsWith('YOUR_')?'configured':'not_configured',market_data:config.MARKET?.CANDLES_URL?'configured':'not_configured',calendar:config.MARKET?.CALENDAR_URL?'configured':'not_configured',checked_at:new Date().toISOString()};
 if(db){try{await db.collection('_health').doc('probe').get();out.firebase='reachable';}catch(e){out.firebase='error: '+e.message;}}
 return out;
}
module.exports={getHealth};
