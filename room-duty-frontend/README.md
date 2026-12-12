# Room Duty - Frontend

React 18 (Vite) mobile-first PWA for the multi-room **Room Duty** app.

## Setup
```bash
npm install
cp .env.example .env     # set VITE_API_URL and optional Firebase web config
npm run dev              # http://localhost:5173
```

## Build
```bash
npm run build
```

## Structure
```text
public/          manifest.webmanifest, icon.svg, firebase-messaging-sw.js
src/
  api/           fetch client (attaches JWT Bearer token)
  context/       AuthContext (register, login, create/join/leave room, update duties)
  lib/           firebase.js (FCM Web Push), live.js (SSE auto-refresh)
  components/    Layout, DutyEditor, FundCard, Leaderboard, MonthSummary, NotePermissions, RateCards, SwapPanel
  pages/         Welcome, RoomSetup, Home, Roster, Menu, Money, Notes, Team
  utils/         dynamic duty metadata & date helpers
```
