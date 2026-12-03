import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, firebaseReady } from "@/lib/firebase";
import { AuthContext } from "@/lib/auth-context";
import * as service from "@/services/auth.service";
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(firebaseReady);
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(
      auth,
      (value) => {
        setUser(value);
        setLoading(false);
      },
      () => {
        setUser(null);
        setLoading(false);
      },
    );
  }, []);
  const wrap =
    (fn) =>
    async (...args) => {
      try {
        return await fn(...args);
      } catch (error) {
        throw new Error(service.authMessage(error), { cause: error });
      }
    };
  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        ready: firebaseReady,
        signIn: wrap(service.signIn),
        signUp: wrap(service.signUp),
        signOut: wrap(service.signOut),
        resetPassword: wrap(service.resetPassword),
        signInWithProvider: wrap(service.signInWithProvider),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
