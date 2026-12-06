import {
  browserPopupRedirectResolver,
  browserSessionPersistence,
  connectAuthEmulator,
  initializeAuth,
} from "firebase/auth";
import { firebaseApp, useFirebaseEmulators } from "./app";
import { clearLegacyAuthStorage } from "./legacy-storage";

if (firebaseApp) clearLegacyAuthStorage(firebaseApp);

export const auth = firebaseApp
  ? initializeAuth(firebaseApp, {
      persistence: browserSessionPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    })
  : null;

if (useFirebaseEmulators && auth && !auth.emulatorConfig) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
}
