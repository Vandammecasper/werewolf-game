import { FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth } from "firebase/auth";
import { Database, getDatabase } from "firebase/database";

export type FirebaseServices = {
  app: FirebaseApp;
  auth: Auth;
  db: Database;
};

function readConfig() {
  const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
  const authDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN;
  const databaseURL = process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL;
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
  const appId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID;
  const messagingSenderId = process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID;
  const storageBucket = process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET;

  if (!apiKey || !databaseURL || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain: authDomain ?? undefined,
    databaseURL,
    projectId,
    appId,
    messagingSenderId,
    storageBucket,
  };
}

export function isFirebaseConfigured(): boolean {
  return readConfig() != null;
}

let cached: FirebaseServices | null = null;

export function getFirebase(): FirebaseServices {
  if (cached) return cached;
  const config = readConfig();
  if (!config) {
    throw new Error(
      "Firebase is not configured. Use local mock mode or set EXPO_PUBLIC_FIREBASE_*."
    );
  }

  const app = getApps().length ? getApp() : initializeApp(config);
  const auth = getAuth(app);
  const db = getDatabase(app);
  cached = { app, auth, db };
  return cached;
}
