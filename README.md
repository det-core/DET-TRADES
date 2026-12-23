# DET TRADES V3

Telegram-only Forex Intelligence & Trading Management Platform — Dark Empire Technologies.

## Implemented in this build
- Firebase Authentication email/password registration and password-based login.
- Password reset link generation; password change with reauthentication.
- Email change with reauthentication and Firebase verification link.
- Passwords are not stored in Firestore.
- Existing chart-analysis, SMC/ICT prompt, confluence and response-validation modules retained.
- Existing scanner and calendar adapters retained; `/marketwatch` scans configured watchlist pairs.
- Existing calculators, trade journal, reports, signals, subscriptions, Paystack, referrals, support and admin commands retained.
- `/academy` exposes a starter topic index only; full lessons/quizzes are not implemented.

## Setup
1. Set a NEW Telegram token in `config.js` (the uploaded token was exposed and has been replaced with a placeholder).
2. Configure Firebase Admin service-account credentials.
3. Set `FIREBASE_WEB.API_KEY` and enable Firebase Console → Authentication → Email/Password.
4. Configure OpenRouter, Paystack and market/calendar provider credentials as required.
5. Keep `config.js` private and out of Git. No `.env` file is used.

## Important migration and delivery notes
- Existing Firestore-only users do not automatically have Firebase Auth identities. They need a secure migration process before password login. Do not restore email-only account linking.
- Password reset and verification links are currently generated and shown in the user's private Telegram chat. For production, integrate a transactional email provider to deliver links by email. Never share these links publicly.
- Email changes are marked unverified until the Firebase verification action is completed.
- Market scanner and news need compatible provider URLs/keys and may need response mapping.
- Academy lessons/quizzes, full affiliate payouts, price alerts and a dedicated admin analytics expansion remain future modules, not completed features.
- AI analysis is educational market research; no broker execution is included.

## Run
```bash
npm install
npm run check
npm test
npm start
```
Use a staging bot and back up Firestore before deploying.
