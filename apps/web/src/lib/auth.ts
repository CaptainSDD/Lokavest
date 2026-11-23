import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInAnonymously,
  signInWithCredential,
  signInWithPopup,
  sendPasswordResetEmail,
  signOut,
  type User,
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { auth } from './firebase';

// The only file that imports firebase/auth directly, so components never
// talk to the SDK themselves — they call these functions instead.

export type { User };

/** Thrown by every function below when `auth` is `null` — see lib/firebase.ts. */
function notConfigured(): Error {
  return Object.assign(new Error('Firebase Authentication is not configured.'), { code: 'auth/not-configured' });
}

export function signUp(email: string, password: string) {
  if (auth === null) return Promise.reject(notConfigured());
  if (auth.currentUser?.isAnonymous) {
    return linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email, password));
  }
  return createUserWithEmailAndPassword(auth, email, password);
}

/** Keep one JS Firebase session across email, web Google and native Google. */
export async function signInWithGoogle() {
  if (auth === null) throw notConfigured();
  if (!Capacitor.isNativePlatform()) {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return signInWithPopup(auth, provider);
  }
  if (!Capacitor.isPluginAvailable('FirebaseAuthentication')) throw notConfigured();
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
  const token = result.credential?.idToken;
  if (!token) {
    throw Object.assign(new Error('No Google identity token returned.'), { code: 'auth/google-token-missing' });
  }
  return signInWithCredential(auth, GoogleAuthProvider.credential(token));
}

/** Anonymous sessions still carry a verified Firebase token to protected APIs. */
export async function signInAsGuest() {
  if (auth === null) return null; // Permit the unconfigured local UI preview.
  if (auth.currentUser !== null) return auth.currentUser;
  return (await signInAnonymously(auth)).user;
}

export function resetPassword(email: string) {
  if (auth === null) return Promise.reject(notConfigured());
  return sendPasswordResetEmail(auth, email);
}

export function isAuthCancelled(error: unknown): boolean {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  return ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', '12501', 'SIGN_IN_CANCELLED', 'signInCanceled'].includes(code);
}

export function signIn(email: string, password: string) {
  if (auth === null) return Promise.reject(notConfigured());
  return signInWithEmailAndPassword(auth, email, password);
}

export function signOutUser() {
  if (auth === null) return Promise.reject(notConfigured());
  return signOut(auth);
}

export function sendVerificationEmail(user: User) {
  return sendEmailVerification(user);
}

export type AuthState =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; user: User };

/**
 * Wraps onAuthStateChanged so callers never see `undefined` mid-resolution,
 * and never see a thrown error either — `unavailable` is a real, renderable
 * state, not an exception to catch.
 */
export function subscribeToAuthState(callback: (state: AuthState) => void): () => void {
  if (auth === null) {
    callback({ status: 'unavailable' });
    return () => undefined;
  }
  return onAuthStateChanged(auth, (user) => {
    callback(user === null ? { status: 'signed-out' } : { status: 'signed-in', user });
  });
}

/** Firebase Auth's own ID token, sent to the API so it can verify who is calling. */
export function currentIdToken(user: User): Promise<string> {
  return user.getIdToken();
}

/**
 * Mints a new ID token instead of reusing the cached one.
 *
 * Needed after the email is verified: `email_verified` is a claim baked into
 * the token when it was issued, so until a fresh one is minted the API keeps
 * being told the address is unverified — for as long as an hour.
 */
export function refreshIdToken(user: User): Promise<string> {
  return user.getIdToken(true);
}
