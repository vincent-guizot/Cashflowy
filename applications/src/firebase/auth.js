import { getAuth, connectAuthEmulator } from "firebase/auth";
import { firebaseApp, useFirebaseEmulators } from "./app";

export const auth = firebaseApp ? getAuth(firebaseApp) : null;

if (useFirebaseEmulators && auth && !auth.emulatorConfig) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
}
