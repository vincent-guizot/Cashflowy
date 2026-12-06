import {
  connectFirestoreEmulator,
  initializeFirestore,
  memoryLocalCache,
} from "firebase/firestore";
import { firebaseApp, useFirebaseEmulators } from "./app";
import { clearLegacyFirestoreStorage } from "./legacy-storage";

if (firebaseApp) clearLegacyFirestoreStorage(firebaseApp);

export const db = firebaseApp
  ? initializeFirestore(firebaseApp, { localCache: memoryLocalCache() })
  : null;
if (useFirebaseEmulators && db) {
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
