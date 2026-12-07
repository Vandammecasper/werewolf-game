# Firebase (gratis Spark-pad)

Geen Cloud Functions. Alleen:

- Anonymous Auth
- Realtime Database + security rules

## Setup

1. Maak een Firebase project (Spark/free).
2. Schakel **Anonymous** sign-in in onder Authentication.
3. Maak een **Realtime Database** aan.
4. Deploy rules:

```bash
npm i -g firebase-tools
firebase login
firebase use <project-id>
firebase deploy --only database
```

5. Kopieer web-config naar `apps/mobile/.env` (zie `.env.example`).

Zonder `.env` draait de app in **local mock mode** (één toestel, in-memory room).
