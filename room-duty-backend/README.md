# Room Duty - Backend

Node.js + Express + MongoDB API for the Room Duty app (duty roster, daily status, name + PIN login, Firebase push reminders).
Frontend lives in a separate repo: `room-duty-frontend`.

## Setup
```bash
npm install
cp .env.example .env     # fill MONGODB_URI, JWT_SECRET (and Firebase when ready)
npm run seed             # creates the 6 members (edit src/seed/seed.js for names)
npm run dev              # http://localhost:5000/api/health
```

## Structure
```
src/
  config/        env, MongoDB, Firebase Admin
  models/        User, Duty, Status
  middleware/    auth (JWT), error handling
  controllers/   auth, duty, status, user
  routes/        all routes under /api
  services/      roster (weekly rotation), notify (Firebase push)
  jobs/          cron: menu auto-close every 5 min, reminders (9 PM night before, 7 AM, 10 AM status nudge)
  seed/          creates the members
```

## API (all under /api, JWT in `Authorization: Bearer <token>` except auth)
| Method | Path | What |
|---|---|---|
| GET | /auth/users | member names (for the login screen) |
| POST | /auth/set-pin | first-time PIN `{userId, pin}` |
| POST | /auth/login | `{userId, pin}` returns token |
| GET | /auth/me | current user |
| GET | /duties?date= | duties for a day (auto-created from the rotation) |
| PATCH | /duties/:id/done | `{done: true/false}` |
| GET | /roster/week?date= | Monday to Saturday duties for the week |
| GET | /meals?date=&type=lunch\|dinner | today's meal: items, suggestions, options, votes, winner (gets or creates it) |
| POST/DELETE | /meals/:id/items | cook adds / removes an item we have |
| POST | /meals/:id/options | anyone adds a dish `{name, source}` |
| DELETE | /meals/:id/options/:optionId | remove a dish (own idea or cook) |
| POST | /meals/:id/open-voting | cook starts voting (needs 2+ dishes) |
| POST | /meals/:id/vote | `{optionId}` (can be changed until closed) |
| POST | /meals/:id/close | cook closes; `{optionId}` only to break a tie |
| GET/POST | /expenses | list recent / add `{title, amount, category, paidBy?, splitWith?}` (split equally) |
| DELETE | /expenses/:id | delete (adder, payer or admin) |
| GET | /balances | what I owe / what is owed to me / payments waiting |
| POST | /settlements | "I have paid" `{to, amount}`, counts after the receiver confirms |
| PATCH | /settlements/:id/confirm \| reject | receiver confirms or rejects |
| DELETE | /settlements/:id | payer cancels a waiting payment |
| POST | /settlements/remind | `{userId}` push reminder to someone who owes me |
| GET | /status?date= | everyone's In room / In class / In office |
| PUT | /status/me | `{location}` for today |
| PUT | /users/me/upi | save UPI ID |
| POST/DELETE | /users/me/fcm-token | register / remove a device for push |

## Firebase push
Firebase console > Project settings > Service accounts > Generate new private key, then
`base64 -w0 serviceAccount.json` and put the result in `FIREBASE_SERVICE_ACCOUNT_BASE64`.
Without it the API still works; reminders are skipped with a warning.

## Roadmap
live updates (Socket.IO).
