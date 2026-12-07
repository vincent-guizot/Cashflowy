import { connectFunctionsEmulator, getFunctions } from "firebase/functions";
import { firebaseApp, useFirebaseEmulators } from "./app";

const backendSetting = import.meta.env.VITE_USE_LOCAL_BACKEND;
export const useDirectFirestore =
  import.meta.env.MODE === "vercel" ||
  import.meta.env.VITE_USE_DIRECT_FIRESTORE === "true";
export const useLocalBackend =
  !useDirectFirestore &&
  (backendSetting === undefined ? !useFirebaseEmulators : backendSetting === "true");

export const functions = firebaseApp && !useDirectFirestore
  ? getFunctions(
      firebaseApp,
      useLocalBackend ? "http://127.0.0.1:5576" : "asia-southeast2",
    )
  : null;

if (!useLocalBackend && useFirebaseEmulators && functions) {
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
}
