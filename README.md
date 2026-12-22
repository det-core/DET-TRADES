# DET Trades V2

Forex Intelligence & Analysis Platform — Dark Empire Technologies.

## Included V2 capabilities

- Existing V1 Telegram registration, analysis, subscriptions, signal feed, profile and admin flows retained.
- Calculator commands: pip distance, risk/reward and position-size estimate.
- Personal trade journal: add, list and close records; performance summary.
- Market scanner adapter and economic-calendar adapter (requires provider credentials/URLs).
- SMC/ICT-oriented AI prompt, structured response validation and confluence scoring framework.
- AI usage logging, admin audit logging and system health reporting.
- Signal expiry scheduler for signals with valid `expires_at` timestamps.
- Firebase collections for journal, reports, usage, audit, health, market data and signal events.

## Requirements

- Node.js 18+
- Telegram bot token
- Firebase Admin service-account credentials
- OpenRouter API key; Anthropic key is optional
- Market-data and economic-calendar provider credentials for live scanner/news functions

## Configuration (config.js only)

This project does not use `.env` files or environment variables. Keep the local `config.js` file for all bot settings and credentials. It is excluded from Git so real keys are not uploaded. The repository includes `config.example.js` as a clean template.

On a fresh clone, create your local config file:

```bash
cp config.example.js config.js
nano config.js
```

Then fill in the Telegram bot token, Firebase service-account private key and email, OpenRouter key, and any optional Paystack/market/calendar settings. Keep the Firebase private key inside the quoted string and represent line breaks as `\n`. Do not commit `config.js`. If a credential was ever pushed publicly, rotate it.

## Install and run

```bash
npm install
npm run check
npm test
npm start
```

PM2:

```bash
pm2 start bot/start.js --name det-trades-bot
pm2 save
```

## New Telegram commands

### Users

```text
/calculator
/calculator pip EURUSD 1.0850 1.0900
/calculator rr 1.0850 1.0820 1.0910
/calculator size 1000 1 EURUSD 30 10
/journal
/journal add EURUSD BUY 1.0850 1.0820 1.0910
/journal close JOURNAL_ID WIN
/report
/scan EURUSD 15min
/news
```

The position-size command expects pip value per standard lot in the user's account currency. This value is broker/instrument-specific; the result is an estimate.

### Admin

```text
/health
/aiusage
/analytics
/signalstats
```

## Provider integration notes

Market scanner and economic news commands are adapter-based. They remain unavailable until a compatible provider URL and key are configured. The adapter expects candle arrays in `values`, `data` or `candles` and common OHLC fields. Provider-specific response mapping may be required.

The chart-annotation module currently validates annotation manifests; it does not yet render a pixel-perfect overlay. Accurate rendering requires normalized coordinates mapped to chart data or a chart-calibration step. The existing V1 screenshot flow remains available.

AI image analysis still uses the V1 two-image 4H/15M workflow. The prompt now requests richer SMC/ICT context, but additional timeframes require adding image/candle capture to the analysis conversation. AI-generated analysis is not a verified market feed or a trading guarantee.

## Firebase collections added

`trade_journal`, `performance_reports`, `ai_usage`, `admin_audit_logs`, `system_health`, `market_snapshots`, `market_events`, `signal_events`, `user_preferences`.

## Important deployment checks

1. Confirm Firebase credentials and Firestore indexes.
2. Confirm existing Firestore transaction schema before relying on revenue totals.
3. Configure a compatible market-data provider and economic-calendar provider.
4. Review Telegram admin IDs and rotate any credentials that may have been exposed.
5. Back up Firestore before deploying.
6. Test in a staging bot before replacing the production process.

No trade execution or broker connection is included. Signals and journal outcomes must be verified and recorded honestly.
