import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../lib/api';
import { isAuthCancelled, resetPassword, signIn, signInWithGoogle, signUp, type User } from '../../lib/auth';
import { firebaseAuthErrorMessage } from '../../lib/copy';
import { resendVerificationEmail } from '../../lib/verification';
import { planEntryLocation, requestedPlanId } from '../home/plan-entry';
import { AuthField } from './AuthField';
import { AuthSheet } from './AuthSheet';
import { firebaseFieldError } from './field-errors';
import { ensureAccountProfile } from './profile';
import { emailSchema, fieldErrors, loginSchema, signupSchema, usernameSchema } from './schemas';
import { useAuthState } from './useAuthState';
import foxMark from '../../assets/lokavest-fox.png';

type Mode = 'login' | 'signup' | 'reset';
type Pending = 'email' | 'google' | 'verification' | null;
type Errors = Partial<Record<'email' | 'username' | 'password', string>>;

export function ResetPasswordPage() {
  return <AuthPage mode="reset" />;
}

export function AuthPage({ mode }: { mode: Mode }) {
  const authState = useAuthState();
  const navigate = useNavigate();
  const planId = requestedPlanId(useLocation().search);
  const authQuery = planId ? `?rencana=${planId}` : '';
  const destination = planId ? planEntryLocation(planId) : '/mulai';
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const pendingRef = useRef(false);
  const [activeFlow, setActiveFlow] = useState(false);
  const [createdUser, setCreatedUser] = useState<User | null>(null);
  const [createdViaGoogle, setCreatedViaGoogle] = useState(false);
  const [success, setSuccess] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [focusTick, setFocusTick] = useState(0);
  const available = authState.status === 'signed-in' || authState.status === 'signed-out';
  const busy = pending !== null;
  const previewLogin = mode === 'login' && authState.status === 'unavailable' && !planId;

  useEffect(() => {
    document.title = `${mode === 'signup' ? 'Buat akun' : mode === 'reset' ? 'Pulihkan kata sandi' : 'Masuk'} — Lokavest`;
  }, [mode]);

  // Focus moves to the first invalid field only when a submit raises errors. Editing a
  // field clears its error, and that must not pull focus away from where the visitor types.
  useEffect(() => {
    if (focusTick > 0) form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [focusTick]);

  // The heading changes to the outcome; move focus with it so a screen reader reads it.
  useEffect(() => {
    if (success) heading.current?.focus();
  }, [success]);

  const raise = (next: Errors) => {
    setErrors(next);
    setFocusTick((tick) => tick + 1);
  };
  const edit = (field: keyof Errors, set: (value: string) => void) => (value: string) => {
    set(value);
    setErrors((previous) => {
      if (previous[field] === undefined) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const begin = (operation: Pending): boolean => {
    if (pendingRef.current) return false;
    pendingRef.current = true;
    setPending(operation);
    setActiveFlow(true);
    setMessage(null);
    return true;
  };
  const end = () => {
    pendingRef.current = false;
    setPending(null);
  };
  const showError = (error: unknown) => {
    if (isAuthCancelled(error)) return;
    const fieldError = createdUser === null ? firebaseFieldError(error) : null;
    if (fieldError !== null) {
      raise({ [fieldError.field]: fieldError.message });
    } else if (error instanceof ApiError && error.code === 'USERNAME_TAKEN' && mode === 'signup' && !createdViaGoogle) {
      raise({ username: 'Nama pengguna ini sudah dipakai. Coba yang lain.' });
    } else if (error instanceof ApiError) {
      setMessage('Akun berhasil diautentikasi, tetapi profil belum tersimpan. Periksa koneksi lalu coba lagi.');
    } else {
      setMessage(firebaseAuthErrorMessage(error));
    }
  };

  const google = async () => {
    if (!available || !begin('google')) return;
    try {
      const { user } = await signInWithGoogle();
      setCreatedUser(user);
      setCreatedViaGoogle(true);
      await ensureAccountProfile(user);
      navigate(destination, { replace: true });
    } catch (error) {
      showError(error);
    } finally {
      end();
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (previewLogin) {
      navigate(destination, { replace: true });
      return;
    }
    if (!available || pendingRef.current) return;
    if (createdUser !== null) {
      if (mode === 'signup' && !createdViaGoogle) {
        const parsedUsername = usernameSchema.safeParse(username);
        if (!parsedUsername.success) { raise({ username: parsedUsername.error.issues[0]?.message }); return; }
      }
      if (!begin('email')) return;
      setErrors({});
      try {
        await ensureAccountProfile(createdUser, mode === 'signup' && !createdViaGoogle ? username.trim() : undefined);
        if (mode === 'signup' && !createdViaGoogle) {
          let sent = false;
          try { await resendVerificationEmail(createdUser); sent = true; } catch { /* Retry from the confirmation screen. */ }
          setVerificationSent(sent);
          setSuccess(true);
        } else navigate(destination, { replace: true });
      } catch (error) { showError(error); }
      finally { end(); }
      return;
    }
    if (mode === 'reset') {
      const parsed = emailSchema.safeParse(email);
      if (!parsed.success) { raise({ email: parsed.error.issues[0]?.message }); return; }
      if (!begin('email')) return;
      setErrors({});
      try {
        await resetPassword(parsed.data);
        setSuccess(true);
      } catch (error) {
        const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : '';
        if (code === 'auth/user-not-found') setSuccess(true);
        else showError(error);
      } finally { end(); }
      return;
    }

    const parsed = mode === 'signup'
      ? signupSchema.safeParse({ email, username, password })
      : loginSchema.safeParse({ email, password });
    if (!parsed.success) { raise(fieldErrors(parsed)); return; }
    setErrors({});
    if (!begin('email')) return;
    try {
      const user = (mode === 'signup'
        ? await signUp(parsed.data.email, parsed.data.password)
        : await signIn(parsed.data.email, parsed.data.password)).user;
      setCreatedUser(user);
      await ensureAccountProfile(user, mode === 'signup' ? username.trim() : undefined);
      if (mode === 'signup') {
        let sent = false;
        try { await resendVerificationEmail(user); sent = true; } catch { /* Display the real send status below. */ }
        setVerificationSent(sent);
        setSuccess(true);
      } else {
        navigate(destination, { replace: true });
      }
    } catch (error) {
      showError(error);
    } finally { end(); }
  };

  const resend = async () => {
    if (createdUser === null || !begin('verification')) return;
    try {
      await resendVerificationEmail(createdUser);
      setVerificationSent(true);
    } catch { setMessage('Email verifikasi belum terkirim. Tunggu sebentar, lalu coba lagi.'); }
    finally { end(); }
  };

  // Keep registration/profile work mounted when Firebase publishes a new user.
  if (authState.status === 'signed-in' && !authState.user.isAnonymous && !activeFlow && mode !== 'reset') {
    return <Navigate to={destination} replace />;
  }

  const disabled = busy || !available;
  return (
    <AuthSheet backTo={planId ? destination : undefined}>
      <section className="lokavest-auth-content">
        <div className="lokavest-auth-mark" aria-hidden="true">
          <img src={foxMark} width={44} height={39} alt="" />
        </div>
        <h1 ref={heading} tabIndex={-1}>{success ? mode === 'reset' ? 'Cek kotak masukmu.' : 'Akunmu sudah siap.' : mode === 'signup' ? <>Mulai langkah<br />usahamu.</> : mode === 'reset' ? <>Lupa kata sandi?<br />Kita bantu.</> : planId ? 'Masuk untuk analisis lokasi.' : <>Selamat datang<br />kembali.</>}</h1>
        <p className="lokavest-auth-deck">
          {success
            ? mode === 'reset'
              ? 'Jika emailmu terdaftar, tautan untuk mengatur ulang kata sandi akan dikirim ke kotak masuk. Periksa juga folder spam.'
              : verificationSent
                ? `Tautan verifikasi sudah dikirim ke ${createdUser?.email ?? email}. Buka emailnya untuk memverifikasi akunmu.`
                : 'Akun berhasil dibuat, tetapi email verifikasi belum terkirim. Coba kirim lagi atau lanjut ke Lokavest.'
            : mode === 'signup'
              ? 'Buat akun untuk mulai merencanakan langkah usahamu bersama Lokavest.'
              : mode === 'reset'
                ? 'Masukkan email akunmu. Kami akan mengirim tautan untuk membuat kata sandi baru.'
                : planId ? 'Setelah masuk, kamu akan kembali ke lokasi dan jenis usaha yang sudah dipilih.' : 'Masuk untuk melanjutkan langkah usahamu bersama Lokavest.'}
        </p>

        {authState.status === 'unavailable' && (
          <p className="lokavest-auth-notice" role="status">{previewLogin ? 'Mode pratinjau. Tekan Masuk tanpa mengisi email atau kata sandi untuk melanjutkan ke Lokavest.' : planId ? 'Layanan akun belum tersedia. Kembali ke pilihan lokasi atau coba lagi nanti.' : 'Layanan akun belum tersedia dalam pratinjau ini. Kembali ke halaman masuk untuk melanjutkan ke Lokavest.'}</p>
        )}
        {authState.status === 'loading' && <p className="lokavest-auth-notice" role="status">Menyiapkan akses akun…</p>}
        {message !== null && <p className="lokavest-auth-error" role="alert">{message}</p>}

        {success ? (
          <div className="lokavest-auth-success-actions">
            {mode === 'signup' ? (
              <>
                <Link className="lokavest-auth-primary" to={destination}>{planId ? 'Kembali ke pilihan lokasi' : 'Lanjut ke Lokavest'}<ForwardArrow /></Link>
                <button className="lokavest-auth-secondary" type="button" disabled={busy} onClick={() => void resend()}>{pending === 'verification' ? 'Mengirim…' : 'Kirim ulang email verifikasi'}</button>
              </>
            ) : <Link className="lokavest-auth-primary" to={`/login${authQuery}`}>Kembali ke halaman masuk<ForwardArrow /></Link>}
          </div>
        ) : (
          <>
            {mode !== 'reset' && createdUser === null && (
              <>
                <button className="lokavest-auth-google" type="button" onClick={() => void google()} disabled={disabled} aria-busy={pending === 'google'}>
                  <GoogleMark /><span>{pending === 'google' ? 'Menghubungkan ke Google…' : 'Lanjutkan dengan Google'}</span>
                </button>
                <div className="lokavest-auth-divider"><span>atau gunakan email</span></div>
              </>
            )}
            {createdUser !== null && <p className="lokavest-auth-notice">Selesaikan profil akun <strong>{createdUser.email}</strong> untuk melanjutkan.</p>}
            <form className="lokavest-auth-form" noValidate onSubmit={(event) => void submit(event)} ref={form} aria-busy={busy}>
              {mode === 'signup' && !createdViaGoogle && <AuthField label="Nama pengguna" name="username" type="text" value={username} onChange={edit('username', setUsername)} error={errors.username} hint="3–20 karakter, diawali huruf. Boleh angka dan garis bawah." autoComplete="username" disabled={busy} />}
              {createdUser === null && <AuthField label="Email" name="email" type="email" value={email} onChange={edit('email', setEmail)} error={errors.email} autoComplete="email" disabled={busy} />}
              {mode !== 'reset' && createdUser === null && <AuthField label="Kata sandi" name="password" type="password" value={password} onChange={edit('password', setPassword)} error={errors.password} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} hint={mode === 'signup' ? 'Minimal 8 karakter, dengan huruf dan angka.' : undefined} disabled={busy} />}
              {mode === 'login' && createdUser === null && <Link className="lokavest-auth-forgot" to={`/lupa-sandi${authQuery}`}>Lupa kata sandi?</Link>}
              <button className="lokavest-auth-primary" type="submit" disabled={busy || (!available && !previewLogin)}>
                <span>{pending === 'email' ? 'Memproses…' : createdUser !== null ? 'Selesaikan profil' : mode === 'signup' ? 'Buat akun' : mode === 'reset' ? 'Kirim tautan pemulihan' : 'Masuk'}</span><ForwardArrow />
              </button>
            </form>
            <p className="lokavest-auth-switch">
              {mode === 'signup' ? <>Sudah punya akun? <Link to={`/login${authQuery}`}>Masuk</Link></> : mode === 'reset' ? <Link to={`/login${authQuery}`}>Kembali ke halaman masuk</Link> : <>Belum punya akun? <Link to={`/signup${authQuery}`}>Daftar</Link></>}
            </p>
          </>
        )}
      </section>
    </AuthSheet>
  );
}

function ForwardArrow() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg>;
}

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6C44.4 38.03 46.98 31.88 46.98 24.55Z" />
      <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.87 23.87 0 0 0 0 21.56l7.98-6.19Z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
    </svg>
  );
}
