# Room Duty - Backend

Node.js + Express + MongoDB API for the multi-room **Room Duty** app (user auth, room creation/join with invite code, customizable auto-split duties, meal voting, shared expenses & room fund, collaborative notes, SSE live sync, and Firebase push notifications).

## Setup
```bash
npm install
cp .env.example .env     # fill MONGODB_URI, JWT_SECRET, CLIENT_ORIGIN (and optional Firebase)
npm run dev              # http://localhost:5001/api/health
```

## Scripts
- `npm run dev` — start API with `node --watch src/server.js`
- `npm start` — start production server (`node src/server.js`)
- `npm test` — run unit tests (`node --test`)
- `npm run test-push [name]` — send a test FCM push notification

## Structure
```text
src/
  config/        env, MongoDB, Firebase Admin, scoring rules
  models/        Room, User, Duty, Meal, Option, Vote, Expense, Settlement, Contribution, Status, Swap, Note
  middleware/    auth (JWT + requireRoom), error handling
  controllers/   auth, room, duty, roster, meal, money, fund, status, swap, members, note, user
  routes/        all routes under /api
  services/      roster (even multi-room rotation), score, money, meal, note, notify (FCM)
  jobs/          cron: menu auto-close every 5 min, daily reminders & weekly winner
  live.js        room-scoped Server-Sent Events (/api/live)
```

## Firebase Push (Optional)
In Firebase Console > Project settings > Service accounts > Generate new private key, base64-encode the JSON file, and set `FIREBASE_SERVICE_ACCOUNT_BASE64` in `.env`. Without it the API still runs and skips push notifications with a warning.
