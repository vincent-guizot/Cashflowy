import { getApps, initializeApp } from "firebase/app";

export function getFirebaseConfig(env) {
  const config = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  };
  return Object.values(config).every(
    (value) =>
      typeof value === "string" && value.trim() && !value.includes("your-"),
  )
    ? config
    : null;
}
export const firebaseConfig = getFirebaseConfig(import.meta.env);
export const firebaseReady = Boolean(firebaseConfig);
export const firebaseApp = firebaseReady
  ? getApps()[0] || initializeApp(firebaseConfig)
  : null;
