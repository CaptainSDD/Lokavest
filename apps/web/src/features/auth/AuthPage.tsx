import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../lib/api';
import { isAuthCancelled, resetPassword, signIn, signInWithGoogle, signUp, type User } from '../../lib/auth';
import { firebaseAuthErrorMessage } from '../../lib/copy';
import { resendVerificationEmail } from '../../lib/verification';
import { planEntryLocation, requestedPlanId } from '../home/plan-entry';
import { AuthField } from './AuthField';
import { PlanReceipt } from './PlanReceipt';
import { AuthSheet } from './AuthSheet';
import { firebaseFieldError } from './field-errors';
import { ensureAccountProfile } from './profile';
import { emailSchema, fieldErrors, loginSchema, passwordRules, passwordSchema, signupSchema } from './schemas';
import { useAuthState } from './useAuthState';

type Mode = 'login' | 'signup' | 'reset';
type Pending = 'email' | 'google' | 'verification' | null;
type Errors = Partial<Record<'email' | 'password', string>>;

export function ResetPasswordPage() {
  return <AuthPage mode="reset" />;
}

export function AuthPage({ mode }: { mode: Mode }) {
  const authState = useAuthState();
  const navigate = useNavigate();
  const location = useLocation();
  const planId = requestedPlanId(location.search);
  // "Masuk dengan email ini" from signup hands the address over in router state, never the URL.
  const handedEmail = (location.state as { email?: unknown } | null)?.email;
  const authQuery = planId ? `?rencana=${planId}` : '';
  const destination = planId ? planEntryLocation(planId) : '/mulai';
  const [email, setEmail] = useState(typeof handedEmail === 'string' ? handedEmail : '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  // Wrong credentials point straight at the reset page instead of leaving a dead end.
  const [suggestReset, setSuggestReset] = useState(false);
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
  // Leaving a filled field checks it straight away, so mistakes surface one at a time
  // instead of all at once on submit. Empty fields are left alone until submit.
  const check = (field: keyof Errors, value: string) => () => {
    if (mode !== 'signup' && field === 'password') return;
    if (value.trim() === '') return;
    const schema = field === 'email' ? emailSchema : passwordSchema;
    const result = schema.safeParse(value);
    if (!result.success) {
      const message = result.error.issues[0]?.message;
      setErrors((previous) => ({ ...previous, [field]: message }));
    }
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
    setSuggestReset(false);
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
    } else if (error instanceof ApiError) {
      setMessage('Akunmu sudah terhubung, tapi profilnya belum tersimpan. Periksa koneksi internetmu, lalu tekan Simpan ulang profil.');
    } else {
      const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
      setSuggestReset(mode === 'login' && ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(code));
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
      if (!begin('email')) return;
      setErrors({});
      try {
        await ensureAccountProfile(createdUser);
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
      ? signupSchema.safeParse({ email, password })
      : loginSchema.safeParse({ email, password });
    if (!parsed.success) { raise(fieldErrors(parsed)); return; }
    setErrors({});
    if (!begin('email')) return;
    try {
      const user = (mode === 'signup'
        ? await signUp(parsed.data.email, parsed.data.password)
        : await signIn(parsed.data.email, parsed.data.password)).user;
      setCreatedUser(user);
      await ensureAccountProfile(user);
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
    <AuthSheet backTo={planId ? destination : undefined} receipt={mode === 'signup'}>
      <section className="lokavest-auth-content">
        <h1 ref={heading} tabIndex={-1}>{success ? mode === 'reset' ? 'Cek kotak masukmu.' : 'Akunmu sudah siap.' : mode === 'signup' ? <>Mulai langkah <br />usahamu.</> : mode === 'reset' ? <>Lupa kata sandi? <br />Kita bantu.</> : planId ? 'Masuk untuk analisis lokasi.' : <>Selamat datang <br />kembali.</>}</h1>
        <p className="lokavest-auth-deck">
          {success
            ? mode === 'reset'
              ? 'Jika emailmu terdaftar, tautan untuk mengatur ulang kata sandi akan dikirim ke kotak masuk. Periksa juga folder spam.'
              : verificationSent
                ? `Tautan verifikasi sudah dikirim ke ${createdUser?.email ?? email}. Buka emailnya untuk memverifikasi akunmu.`
                : 'Akun berhasil dibuat, tetapi email verifikasi belum terkirim. Coba kirim lagi atau lanjut ke Lokavest.'
            : mode === 'signup'
              ? 'Simpan rencana dan hitungan modalmu, lanjutkan kapan saja.'
              : mode === 'reset'
                ? 'Masukkan email akunmu. Kami akan mengirim tautan untuk membuat kata sandi baru.'
                : planId ? 'Setelah masuk, kamu akan kembali ke lokasi dan jenis usaha yang sudah dipilih.' : 'Rencana dan hitunganmu menunggu di akunmu.'}
        </p>
        {!success && mode === 'signup' && !planId && <PlanReceipt compact />}

        <div className="lokavest-auth-panel">
        {authState.status === 'unavailable' && (
          <p className="lokavest-auth-notice" role="status">{previewLogin ? 'Mode pratinjau. Tekan Masuk tanpa mengisi email atau kata sandi untuk melanjutkan ke Lokavest.' : planId ? 'Layanan akun belum tersedia. Kembali ke pilihan lokasi atau coba lagi nanti.' : 'Layanan akun belum tersedia dalam pratinjau ini. Kembali ke halaman masuk untuk melanjutkan ke Lokavest.'}</p>
        )}
        {authState.status === 'loading' && <p className="lokavest-auth-notice" role="status">Menyiapkan akses akun…</p>}
        {message !== null && (
          <p className="lokavest-auth-error" role="alert">
            <FormAlertIcon />
            <span>{message}{suggestReset && <> <Link to={`/lupa-sandi${authQuery}`}>Lupa kata sandi?</Link></>}</span>
          </p>
        )}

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
                <div className="lokavest-auth-divider"><span>{mode === 'signup' ? 'atau daftar dengan email' : 'atau masuk dengan email'}</span></div>
              </>
            )}
            {createdUser !== null && <p className="lokavest-auth-notice">Akun <strong>{createdUser.email}</strong> sudah terhubung. Tinggal simpan profilnya untuk melanjutkan.</p>}
            <form className="lokavest-auth-form" noValidate onSubmit={(event) => void submit(event)} ref={form} aria-busy={busy}>
              {createdUser === null && <AuthField label="Email" name="email" type="email" value={email} onChange={edit('email', setEmail)} error={errors.email} onBlur={check('email', email)} autoComplete="email" disabled={busy}
                action={mode === 'signup' && errors.email?.startsWith('Email ini sudah terdaftar') ? <Link className="lokavest-auth-recover" to={`/login${authQuery}`} state={{ email: email.trim() }}>Masuk dengan email ini<ForwardArrow /></Link> : undefined} />}
              {mode !== 'reset' && createdUser === null && <AuthField label="Kata sandi" name="password" type="password" value={password} onChange={edit('password', setPassword)} error={errors.password} onBlur={check('password', password)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} rules={mode === 'signup' ? passwordRules(password) : undefined} disabled={busy}
                labelAside={mode === 'login' ? <Link className="lokavest-auth-forgot" to={`/lupa-sandi${authQuery}`}>Lupa kata sandi?</Link> : undefined} />}
              <button className="lokavest-auth-primary" type="submit" disabled={busy || (!available && !previewLogin)}>
                <span>{pending === 'email' ? 'Memproses…' : createdUser !== null ? 'Simpan ulang profil' : mode === 'signup' ? 'Buat akun' : mode === 'reset' ? 'Kirim tautan pemulihan' : 'Masuk'}</span><ForwardArrow />
              </button>
              {mode === 'signup' && createdUser === null && (
                <p className="lokavest-auth-assure"><ShieldIcon />Daftar gratis. Datamu hanya dipakai untuk menyimpan rencanamu.</p>
              )}
            </form>
            <p className="lokavest-auth-switch">
              {mode === 'signup' ? <>Sudah punya akun? <Link to={`/login${authQuery}`}>Masuk</Link></> : mode === 'reset' ? <Link to={`/login${authQuery}`}>Kembali ke halaman masuk</Link> : <>Belum punya akun? <Link to={`/signup${authQuery}`}>Daftar</Link></>}
            </p>
          </>
        )}
        </div>
      </section>
    </AuthSheet>
  );
}

function ForwardArrow() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg>;
}

function ShieldIcon() {
  return <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 2.5 4 5v4.6c0 3.7 2.6 6.6 6 7.9 3.4-1.3 6-4.2 6-7.9V5l-6-2.5Z" /><path d="m7.4 10 1.9 1.9 3.4-3.6" /></svg>;
}

function FormAlertIcon() {
  return <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.5" /><path d="M10 6.2v4.6M10 13.7h.01" /></svg>;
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
