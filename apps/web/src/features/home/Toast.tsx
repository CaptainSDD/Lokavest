import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import './toast.css';

/** How long a warning stays before it clears itself. */
export const TOAST_MS = 5000;
/** Shorter on the plan form steps, where it covers the form being filled in. */
export const FORM_TOAST_MS = 3000;

/**
 * Pop-up that drops in at the top of the screen and fades away after `duration`: red for what still needs fixing,
 * green (`tone="success"`) for what worked. A new list (even with the same words) restarts the clock.
 */
export function Toast({ messages, onClose, tone, action, duration = TOAST_MS }: { messages: string[]; onClose: () => void; tone?: 'success'; action?: ReactNode; duration?: number }) {
  const close = useRef(onClose);
  close.current = onClose;
  // A new number for every new list, so the countdown bar and the fade start over together with the timer.
  const run = useRef({ messages, count: 0 });
  if (run.current.messages !== messages) run.current = { messages, count: run.current.count + 1 };
  useEffect(() => {
    if (!messages.length) return;
    const timer = window.setTimeout(() => close.current(), duration);
    return () => window.clearTimeout(timer);
  }, [messages, duration]);
  const success = tone === 'success';
  const toast = messages.length ? <div key={run.current.count} className={success ? 'lv-toast is-success' : 'lv-toast'} role={success ? undefined : 'alert'} style={{ animationDelay: `0s, ${duration - 400}ms` }}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{success ? <><circle cx="12" cy="12" r="9.5" /><path d="m7.5 12.5 3 3 6-6.5" /></> : <><path d="M12 3 2.5 20h19z" /><path d="M12 10v4.5M12 17.5h.01" /></>}</svg>
    <div>
      <strong>{success ? 'Berhasil!' : 'Periksa lagi isianmu'}</strong>
      <ul>{messages.map((message) => <li key={message}>{message}</li>)}</ul>
      {action}
    </div>
    <button type="button" aria-label={success ? 'Tutup pemberitahuan' : 'Tutup peringatan'} onClick={onClose}>×</button>
    <i className="lv-toast-timer" style={{ animationDuration: `${duration}ms` }} aria-hidden="true" />
  </div> : null;
  // Success is announced politely, so its live region has to exist before the words appear.
  if (success) return createPortal(<div role="status">{toast}</div>, document.body);
  return toast && createPortal(toast, document.body);
}
