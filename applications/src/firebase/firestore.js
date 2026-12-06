import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  connectFirestoreEmulator,
} from "firebase/firestore";
import { firebaseApp, useFirebaseEmulators } from "./app";

export const db = firebaseApp
  ? initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    })
  : null;
if (useFirebaseEmulators && db) {
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
