# Room Duty

A full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) mobile-first web application / PWA that helps roommates organize daily chores, split expenses, vote on meals, share notes, and stay in sync inside isolated rooms.

- **Live Frontend (Vercel):** https://frigga-cloud-assignment.vercel.app
- **Live Backend Health (Render):** https://room-duty-backend-arc3.onrender.com/api/health

---

## Problem Statement

Shared rooms and student flats often struggle with unfair chore distribution, forgotten duties, confusion over what to cook, messy expense tracking, and scattered notes across chat apps. **Room Duty** solves this in one lightweight app where any group can create a private room, customize their own duties, invite roommates with a 6-character room code, and let the system split work fairly every day.

---

## Features & Functionality

- **Welcome, Sign Up & Sign In:** JWT-authenticated user accounts with `bcryptjs` password hashing.
- **Create Room or Join via Room Code:**
  - **Create Room:** Name your room, customize duties (rename, add custom duties, set *Once/day* vs *Lunch & Dinner*, people required, and star-rating toggle), and receive a unique 6-character room code.
  - **Join Room:** Enter a room code to join an existing room and automatically trigger duty re-splitting across all members.
- **Automatic Fair Duty Splitting (`1..N` Members):**
  - Balances daily assignments using each member's weekly duty load and duty-type history.
  - Adds **Rest** days automatically only when active members exceed available duty slots (or on Sunday for the weekly top performer when 4+ active members are in the room).
  - Supports **duty swaps**, admin reassignments, and **away mode** (temporarily excludes away members and re-plans pending duties).
- **Ratings & Weekly Leaderboard:** Rate completed duties (1–5 stars), compute on-time completion scores against configurable deadlines, track streaks, and reward the weekly top performer with Sunday rest.
- **Daily Meal Planner & Voting:** Cooks list available ingredients, get dish suggestions, open voting for Lunch/Dinner, and auto-close polls when everyone votes or the cutoff time arrives.
- **Shared Expenses, Room Fund & UPI Payments:**
  - Integer-paise expense accounting (`splitEqually`) to prevent rounding drift, minimal-transaction settlement plan (`settlePlan`), and confirmation workflow (`marked` -> `confirmed` / `rejected`).
  - Monthly shared **Room Fund** with collector tracking, member payment verification, and direct UPI deep links (`upi://pay`, Google Pay, PhonePe, Paytm) + QR codes (`qrcode.react`).
- **Collaborative Notes:** Every room has a shared Common Room Note plus personal notes with granular per-user permissions (`private`, `none`, `read_only`, `read_write`).
- **Live Sync & Push Notifications:**
  - Real-time updates per room via **Server-Sent Events** (`GET /api/live`).
  - Scheduled reminders (`node-cron`) and **Firebase Cloud Messaging (FCM)** push notifications (morning/night duty reminders, 10 AM location status nudge, weekly winner announcement).

---

## Technologies Used

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 5, React Router 6, Lucide Icons, `qrcode.react`, Firebase Web SDK (FCM + Service Worker) |
| **Backend** | Node.js (ESM), Express.js, Mongoose, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `express-rate-limit`, `helmet`, `cors`, `node-cron`, `firebase-admin` |
| **Database** | MongoDB Atlas |
| **Deployment** | Vercel (Frontend), Render (Backend) |

---

## Application Architecture

```text
Frigga-Cloud-Assignment/
├── room-duty-frontend/          # React + Vite PWA
│   ├── public/                  # Manifest, SVG icon, firebase-messaging-sw.js
│   ├── src/
│   │   ├── api/client.js        # Fetch wrapper attaching JWT Bearer token
│   │   ├── context/AuthContext.jsx
│   │   ├── components/          # DutyEditor, FundCard, Leaderboard, SwapPanel, RateCards, etc.
│   │   ├── lib/                 # firebase.js (FCM), live.js (EventSource SSE)
│   │   ├── pages/               # Welcome, RoomSetup, Home, Roster, Menu, Money, Notes, Team
│   │   └── utils/               # Dynamic duty metadata, date helpers
│   └── vercel.json              # SPA rewrites preserving SW & static assets
└── room-duty-backend/           # Node.js + Express + Mongoose API
    ├── src/
    │   ├── config/              # env.js, db.js, firebase.js, scoring.js
    │   ├── controllers/         # auth, room, duty, roster, meal, money, fund, note, swap, status, members, user
    │   ├── jobs/                # menu.js, reminders.js (node-cron)
    │   ├── middleware/          # auth.js (requireAuth, requireRoom), error.js
    │   ├── models/              # Room, User, Duty, Meal, Option, Vote, Expense, Settlement, Contribution, Status, Swap, Note
    │   ├── routes/index.js      # /api/* routes
    │   ├── services/            # roster.service.js, score.service.js, money.service.js, meal.service.js, note.service.js, notify.service.js
    │   └── live.js              # Room-scoped SSE broadcast middleware
    └── package.json
```

### Multi-Room Data Flow
1. **Authentication & Room Isolation:** `requireAuth` validates the JWT and attaches `{ id, name, role, roomId }`. `requireRoom` protects all room endpoints so users must create or join a room first. Every domain model (`Duty`, `Meal`, `Expense`, `Settlement`, `Contribution`, `Status`, `Swap`, `Note`) is indexed and filtered by `roomId`.
2. **Real-Time Updates:** Write requests (`POST`, `PUT`, `PATCH`, `DELETE`) trigger `broadcast(req.user?.roomId)` in `live.js`, emitting an SSE `changed` event only to connected clients in the same room.

---

## Setup & Installation

### Prerequisites
- Node.js 20+ and npm
- MongoDB Atlas connection string (or local MongoDB)
- *(Optional)* Firebase project for Web Push notifications

### 1. Clone the Repository
```bash
git clone https://github.com/bhawani2005/frigga-cloud-assignment.git
cd frigga-cloud-assignment
```

### 2. Backend Setup (`room-duty-backend`)
```bash
cd room-duty-backend
npm install
cp .env.example .env
```
Fill in `room-duty-backend/.env`:
```env
PORT=5001
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_random_secret_key
CLIENT_ORIGIN=http://localhost:5173
TZ_NAME=Asia/Kolkata
# Optional: base64-encoded Firebase service account JSON
FIREBASE_SERVICE_ACCOUNT_BASE64=
```
Start the backend:
```bash
npm run dev
```
Verify at `http://localhost:5001/api/health` -> `{"ok":true}`.

### 3. Frontend Setup (`room-duty-frontend`)
Open a second terminal:
```bash
cd room-duty-frontend
npm install
cp .env.example .env
```
Fill in `room-duty-frontend/.env`:
```env
VITE_API_URL=http://localhost:5001/api
# Optional Firebase Web App config + VAPID key for push notifications
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_VAPID_KEY=
```
Start the frontend:
```bash
npm run dev
```
Open **`http://localhost:5173/`** in your browser.

---

## Running Tests

In `room-duty-backend`:
```bash
npm test
```
Frontend production build check in `room-duty-frontend`:
```bash
npm run build
```

---

## Screenshots / Demonstration

> **Live App:** https://frigga-cloud-assignment.vercel.app

<!-- Add screenshots into docs/screenshots/ and update the filenames below -->
| Screen | Preview |
|---|---|
| Welcome & Sign In | `docs/screenshots/welcome.png` |
| Create / Join Room & Duty Customizer | `docs/screenshots/room-setup.png` |
| Daily Duties Dashboard | `docs/screenshots/home.png` |
| Weekly Roster & Leaderboard | `docs/screenshots/roster.png` |
| Expenses, Room Fund & UPI | `docs/screenshots/money.png` |

---

## Known Limitations

- **Render Free Tier Cold Starts:** On Render's free plan, the backend spins down after ~15 minutes of inactivity, causing a 30–50 second delay on the first request after idle.
- **In-Memory SSE Connections:** `/api/live` tracks connected SSE clients in process memory (`live.js`), which is designed for a single backend instance (scaling to multiple instances would require a pub/sub broker such as Redis).
- **Scheduled Cron Jobs:** `node-cron` reminders (`reminders.js` and `menu.js`) run inside the Node.js process, so if a free-tier instance is asleep at a scheduled time, reminders will not fire until the service is awake or moved to an always-on instance / external cron trigger.
- **Web Push Browser Support:** Firebase Cloud Messaging requires HTTPS in production, explicit browser notification permission, and on iOS Safari requires adding the PWA to the Home Screen first.

---

## AI Development Experience (Code0 VS Code Extension)

During development, the **Code0 VS Code Extension** (`frigga.code0`) was used to assist with testing, code review, validation, and understanding.

### Specific Tasks Using Code0

> *(Update these entries with the exact Code0 sessions you ran and verified in VS Code)*

1. **Automated Unit Testing (`room-duty-backend`):**
   - **How Code0 helped:** Generated unit tests for duty splitting (`assignFairly` / `planFor`), integer-paise expense splits (`splitEqually`), and time-penalty scoring (`computeTimeScore`).
   - **Independent verification:** Reviewed assertions for 2–8 member rooms and conditional rest rules, ran `npm test`, and verified all cases passed.
   - **Outcome:** Added a repeatable test suite to validate core scheduling and money math without hitting production data.

2. **Input Validation & Edge-Case Review (`room.controller.js` / `note.controller.js`):**
   - **How Code0 helped:** Audited room creation, room code joining, duty modification, and note permission inputs for missing validation or authorization gaps.
   - **Independent verification:** Tested invalid room codes, duplicate email registration, and unauthorized non-admin duty edits via HTTP requests and UI forms.
   - **Outcome:** Confirmed proper `400`/`403`/`404`/`409` responses and `roomId` isolation across rooms.

3. **Algorithm Walkthrough & Optimization (`roster.service.js`):**
   - **How Code0 helped:** Explained how `weeklyLoad` and `assignFairly` balance work counts across variable room sizes and handle dates prior to `room.createdAt`.
   - **Independent verification:** Traced multi-day schedules across 2-member to 8-member test cases and checked the live Weekly Roster matrix in the browser.
   - **Outcome:** Verified even distribution (`max - min <= 1`) and ensured no pre-creation fake missed duties appear on the leaderboard.

4. **Frontend Component Review (`DutyEditor.jsx` / `Roster.jsx`):**
   - **How Code0 helped:** Reviewed dynamic duty badge rendering (`getDutyMeta`) and responsive table layout for mobile viewports.
   - **Independent verification:** Tested adding custom duties in the UI, switching between `Once/day` and `Lunch & Dinner`, and inspecting the 7-day matrix on narrow screens.
   - **Outcome:** Confirmed `npm run build` succeeded cleanly and all duties display without layout clipping.
