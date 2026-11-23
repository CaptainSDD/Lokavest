import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  enabled: true,
  native: false,
  plugin: true,
  auth: { currentUser: null as null | { isAnonymous: boolean } },
  create: vi.fn(), link: vi.fn(), password: vi.fn(), anonymous: vi.fn(),
  popup: vi.fn(), credential: vi.fn(), reset: vi.fn(),
  nativeGoogle: vi.fn(), providerParams: vi.fn(),
}));

vi.mock('./firebase', () => ({ get auth() { return mocks.enabled ? mocks.auth : null; } }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => mocks.native, isPluginAvailable: () => mocks.plugin } }));
vi.mock('@capacitor-firebase/authentication', () => ({ FirebaseAuthentication: { signInWithGoogle: mocks.nativeGoogle } }));
vi.mock('firebase/auth', () => {
  class GoogleAuthProvider {
    setCustomParameters = mocks.providerParams;
    static credential(token: string) { return { googleToken: token }; }
  }
  return {
    GoogleAuthProvider,
    EmailAuthProvider: { credential: (email: string, password: string) => ({ email, password }) },
    createUserWithEmailAndPassword: mocks.create,
    linkWithCredential: mocks.link,
    signInWithEmailAndPassword: mocks.password,
    signInAnonymously: mocks.anonymous,
    signInWithPopup: mocks.popup,
    signInWithCredential: mocks.credential,
    sendPasswordResetEmail: mocks.reset,
    onAuthStateChanged: vi.fn(), sendEmailVerification: vi.fn(), signOut: vi.fn(),
  };
});

import { isAuthCancelled, resetPassword, signIn, signInAsGuest, signInWithGoogle, signUp } from './auth';

describe('Firebase account and Google entry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.enabled = true;
    mocks.native = false;
    mocks.plugin = true;
    mocks.auth.currentUser = null;
  });

  it('uses a provider popup with account selection on the web', async () => {
    mocks.popup.mockResolvedValue({ user: { uid: 'web' } });
    await expect(signInWithGoogle()).resolves.toEqual({ user: { uid: 'web' } });
    expect(mocks.providerParams).toHaveBeenCalledWith({ prompt: 'select_account' });
    expect(mocks.nativeGoogle).not.toHaveBeenCalled();
  });

  it('uses native Google credentials rather than a WebView popup on Android', async () => {
    mocks.native = true;
    mocks.nativeGoogle.mockResolvedValue({ credential: { idToken: 'provider-token' } });
    mocks.credential.mockResolvedValue({ user: { uid: 'native' } });
    await signInWithGoogle();
    expect(mocks.nativeGoogle).toHaveBeenCalledWith({ skipNativeAuth: true });
    expect(mocks.credential).toHaveBeenCalledWith(mocks.auth, { googleToken: 'provider-token' });
    expect(mocks.popup).not.toHaveBeenCalled();
  });

  it('does not create a JS session when native Google returns no identity token', async () => {
    mocks.native = true;
    mocks.nativeGoogle.mockResolvedValue({ credential: null });
    await expect(signInWithGoogle()).rejects.toMatchObject({ code: 'auth/google-token-missing' });
    expect(mocks.credential).not.toHaveBeenCalled();
  });

  it('reports unconfigured native builds without calling an unavailable plugin', async () => {
    mocks.native = true;
    mocks.plugin = false;
    await expect(signInWithGoogle()).rejects.toMatchObject({ code: 'auth/not-configured' });
    expect(mocks.nativeGoogle).not.toHaveBeenCalled();
  });

  it('does not attempt authentication with missing configuration', async () => {
    mocks.enabled = false;
    await expect(signInWithGoogle()).rejects.toMatchObject({ code: 'auth/not-configured' });
    await expect(signIn('person@gmail.com', 'password1')).rejects.toMatchObject({ code: 'auth/not-configured' });
    expect(mocks.popup).not.toHaveBeenCalled();
    expect(mocks.password).not.toHaveBeenCalled();
  });

  it('preserves an anonymous identity when registering with email', async () => {
    mocks.auth.currentUser = { isAnonymous: true };
    await signUp('person@gmail.com', 'password1');
    expect(mocks.link).toHaveBeenCalledWith(mocks.auth.currentUser, { email: 'person@gmail.com', password: 'password1' });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('creates a password account when there is no anonymous session', async () => {
    await signUp('person@gmail.com', 'password1');
    expect(mocks.create).toHaveBeenCalledWith(mocks.auth, 'person@gmail.com', 'password1');
  });

  it('uses Firebase anonymous auth for guests without bypassing backend tokens', async () => {
    mocks.anonymous.mockResolvedValue({ user: { uid: 'guest', isAnonymous: true } });
    await expect(signInAsGuest()).resolves.toMatchObject({ uid: 'guest' });
    expect(mocks.anonymous).toHaveBeenCalledWith(mocks.auth);
  });

  it('does not replace an already signed-in account with an anonymous account', async () => {
    mocks.auth.currentUser = { isAnonymous: false };
    await expect(signInAsGuest()).resolves.toBe(mocks.auth.currentUser);
    expect(mocks.anonymous).not.toHaveBeenCalled();
  });

  it('allows only the local preview fallback when auth is unconfigured', async () => {
    mocks.enabled = false;
    await expect(signInAsGuest()).resolves.toBeNull();
    expect(mocks.anonymous).not.toHaveBeenCalled();
  });

  it('delegates reset emails without handling passwords locally', async () => {
    await resetPassword('person@gmail.com');
    expect(mocks.reset).toHaveBeenCalledWith(mocks.auth, 'person@gmail.com');
  });

  it('distinguishes cancelled sign-in from genuine provider failures', () => {
    expect(isAuthCancelled({ code: 'auth/popup-closed-by-user' })).toBe(true);
    expect(isAuthCancelled({ code: '12501' })).toBe(true);
    expect(isAuthCancelled({ code: 'auth/network-request-failed' })).toBe(false);
  });
});
