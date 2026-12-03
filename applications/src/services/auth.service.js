import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
function requireAuth() {
  if (!auth)
    throw new Error(
      "Layanan akun belum tersedia. Konfigurasi Firebase diperlukan.",
    );
  return auth;
}
export const signIn = (email, password) =>
  signInWithEmailAndPassword(requireAuth(), email, password);
export async function signUp(name, email, password) {
  const credential = await createUserWithEmailAndPassword(
    requireAuth(),
    email,
    password,
  );
  await updateProfile(credential.user, { displayName: name });
  return credential;
}
export const signOut = () => firebaseSignOut(requireAuth());
export const resetPassword = (email) =>
  sendPasswordResetEmail(requireAuth(), email);
export const signInWithProvider = (provider) =>
  signInWithPopup(
    requireAuth(),
    provider === "apple"
      ? new OAuthProvider("apple.com")
      : new GoogleAuthProvider(),
  );
export function authMessage(error) {
  const messages = {
    "auth/invalid-credential": "Email atau kata sandi belum sesuai.",
    "auth/email-already-in-use": "Email ini sudah terdaftar.",
    "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi nanti.",
    "auth/network-request-failed": "Koneksi terputus. Periksa internetmu.",
    "auth/popup-closed-by-user": "Proses masuk dibatalkan.",
    "auth/operation-not-allowed": "Metode masuk ini belum tersedia.",
  };
  return (
    messages[error?.code] ||
    error?.message ||
    "Terjadi kesalahan. Silakan coba lagi."
  );
}
