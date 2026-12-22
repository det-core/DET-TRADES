// ============================================================
//  bot/start.js — Standalone Bot Process
//  Run: node bot/start.js
//  Or add to package.json scripts: "bot": "node bot/start.js"
//  DET Trades | Dark Empire Technologies
// ============================================================

const { launchBot } = require("./bot");

console.log(`
┌⪼❏ DET TRADES BOT
├◆ Starting up...
│
│  Dark Empire Technologies
│
└ ❏ Initializing...
`);

launchBot()
  .then(() => {
    console.log(`
┌⪼❏ DET TRADES BOT
├◆ 🟢 ONLINE
│
│  Bot is running and ready.
│
└ ❏ DARK EMPIRE TECHNOLOGIES
`);
  })
  .catch((err) => {
    console.error("❌ Bot failed to start:", err.message);
    process.exit(1);
  });
