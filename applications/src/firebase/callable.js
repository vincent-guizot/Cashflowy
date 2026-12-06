import { connectFunctionsEmulator, getFunctions } from "firebase/functions";
import { firebaseApp, useFirebaseEmulators } from "./app";

export const functions = firebaseApp
  ? getFunctions(firebaseApp, "asia-southeast2")
  : null;

if (useFirebaseEmulators && functions) {
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
}
