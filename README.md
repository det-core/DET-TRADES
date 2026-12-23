# DET TRADES V3.1

Telegram-only Forex Intelligence & Trading Management Bot — Dark Empire Technologies.

## Analysis workflow
- Analysis uses four screenshots in order: Daily (1D), 4-hour (4H), 1-hour (1H), and 15-minute (15M).
- Daily provides broad directional context; 4H provides structure; 1H develops the setup; 15M is used for entry confirmation.
- AI must identify timeframe conflicts and return NEUTRAL / no setup when evidence is insufficient.
- Fixed premium custom-risk flow so it starts with the Daily chart.
- OpenRouter primary and fallback models are tried; malformed/truncated JSON triggers the next configured provider.
- Output token allowance increased.

## Market data
- Twelve Data requests use `/time_series` and normalize intervals to `1day`, `4h`, `1h`, and `15min`.
- Set `MARKET.CANDLES_URL` to `https://api.twelvedata.com` and configure a valid API key.
- Economic calendar is optional and disabled by default; enable only after confirming endpoint availability and response format.

## Admin commands
`/admin`, `/stats`, `/health`, `/analytics`, `/aiusage`, `/signalstats`,
`/ban <tg_id> [reason]`, `/unban <tg_id>`,
`/activate <tg_id> <weekly|monthly> <days>`,
`/gift <tg_id> <weekly|monthly> <days> [reason]`,
`/deactivate <tg_id>`, `/lookup <tg_id or @username>`,
`/signal <PAIR> <BULLISH|BEARISH> <entry_from> <entry_to> <SL> <TP1> [TP2] [TP3]`,
`/outcome <signal_id> <win|loss|breakeven>`,
`/broadcast <all|free|weekly|monthly> <message>`,
`/addchannel <@username>`, `/removechannel <@username>`, `/channels`,
`/maintenance <on|off>`, `/buttons <on|off>`, `/reply <tg_id> <message>`,
`/shutdown`, `/restart` (PM2 process name must be `det-trades-bot`).

## User commands
`/start`, `/analyze`, `/signals`, `/history`, `/profile`, `/referral`,
`/subscribe`, `/support`, `/help`, `/forgotpassword`, `/marketwatch`,
`/calculator`, `/journal`, `/report`, `/scan`, `/news`, `/menu`.

## Known limitations
- `/academy` is not registered; Academy lessons/quizzes are not implemented.
- Full affiliate payouts and automated price alerts are not implemented.
- `/news` requires a working economic-calendar endpoint. Calendar is disabled by default.
- Scanner output is a basic candle-range observation, not a complete SMC/ICT signal engine.
- PM2 commands require PM2 installed and app registered as `det-trades-bot`.
- No broker execution is included. Analysis is educational and not a promise of outcomes.

## Setup
1. Keep `config.js` private and excluded from Git. Commit only `config.example.js`.
2. Configure Telegram, Firebase, OpenRouter and Twelve Data credentials in `config.js`.
3. Install dependencies with `npm install`.
4. Run `npm run check && npm test`.
5. Start locally with `npm start`; use PM2 for production supervision.

Never commit real API keys, bot tokens, Firebase private keys, or payment secrets.
