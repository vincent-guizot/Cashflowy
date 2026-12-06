import { useEffect, useState } from "react";
import { onIdTokenChanged } from "firebase/auth";
import { auth, firebaseReady } from "@/lib/firebase";
import { AuthContext } from "@/lib/auth-context";
import * as service from "@/services/auth.service";
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(firebaseReady);
  const [sessionVersion, setSessionVersion] = useState(0);
  useEffect(() => {
    if (!auth) return;
    return onIdTokenChanged(
      auth,
      (value) => {
        setUser(value);
        setSessionVersion((version) => version + 1);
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
        sessionVersion,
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
