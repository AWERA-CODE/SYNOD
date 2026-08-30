# SYNOD

SYNOD is a focused collaborative coding workspace. Users can work in the same realtime code editor and leave shared notes for the next session.
Live demo - https://synod-c9462.web.app/
## Stack

- React, TypeScript, and Vite
- Monaco Editor
- Yjs for conflict-free collaborative editing
- Firebase Authentication, Firestore, and Realtime Database
- Tauri planned for the Windows desktop client

## Local setup

```bash
npm install
cp .env.example .env
npm run dev
```

Fill the Firebase values in `.env` before opening a room. The app intentionally does not use Firebase Cloud Storage so it can remain compatible with a no-billing Firebase setup.

## Firebase rules

The checked-in `firestore.rules` and `database.rules.json` require authenticated access. If you install the Firebase CLI, deploy them with:

```bash
firebase login
firebase use synod-c9462
firebase deploy --only firestore:rules,database
```

## Windows desktop app

The Tauri desktop shell is in `src-tauri/`. After installing Rust and the Windows WebView2/C++ prerequisites:

```bash
npm install
npm run desktop:dev
npm run desktop:build
```

The desktop app uses the same Firebase environment and React frontend as the browser app.
