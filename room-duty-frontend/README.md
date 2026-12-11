# Room Duty - Frontend

React (Vite) mobile-first web app / PWA for the Room Duty app. Backend lives in `room-duty-backend`.

## Setup
```bash
npm install
cp .env.example .env     # set VITE_API_URL and the Firebase web config
npm run dev              # http://localhost:5173
```

## Structure
```
public/        manifest, icon, firebase-messaging-sw.js (push when app is closed)
src/
  api/         fetch client (adds the JWT)
  context/     AuthContext (login, set PIN, logout)
  lib/         firebase.js (enable push, save device token)
  components/  Layout + bottom nav, ComingSoon
  pages/       Login, Home, Team done. Roster, Home, Team done. Menu, Money are placeholders
  utils/       duty + location constants
```

## Push notifications (Firebase)
1. Firebase console > create project > add a Web app > copy the config into `.env`.
2. Project settings > Cloud Messaging > Web Push certificates > generate key pair > `VITE_FIREBASE_VAPID_KEY`.
3. Open the app, tap "Turn on duty reminders". On iPhone, add the app to the Home Screen first.

## Roadmap
Roster page, Menu (items, suggestions, own idea, voting), Money (expenses, UPI pay).
