import { getAuth, connectAuthEmulator } from "firebase/auth";
import { firebaseApp } from "./app";
export const auth = firebaseApp ? getAuth(firebaseApp) : null;
if (
  auth &&
  import.meta.env.DEV &&
  import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true" &&
  !auth.emulatorConfig
)
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
