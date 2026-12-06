import { getApps, initializeApp } from "firebase/app";

export function getFirebaseConfig(env) {
  const config = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  };
  const configured = (value) =>
    typeof value === "string" && value.trim() && !value.includes("your-");
  if (!Object.values(config).every(configured)) return null;
  if (configured(env.VITE_FIREBASE_STORAGE_BUCKET)) {
    config.storageBucket = env.VITE_FIREBASE_STORAGE_BUCKET;
  }
  return config;
}

export const firebaseConfig = getFirebaseConfig(import.meta.env);
export const firebaseReady = Boolean(firebaseConfig);
export const useFirebaseEmulators =
  import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true";
export const firebaseApp = firebaseReady
  ? getApps()[0] || initializeApp(firebaseConfig)
  : null;
