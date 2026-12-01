import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './toast.css';

/** How long a warning stays before it clears itself. */
export const TOAST_MS = 5000;

/**
 * Red warning that drops in at the top of the screen, lists what still needs fixing, and leaves after five seconds.
 * A new list (even with the same words) restarts the clock.
 */
export function Toast({ messages, onClose }: { messages: string[]; onClose: () => void }) {
  const close = useRef(onClose);
  close.current = onClose;
  // A new number for every new list, so the countdown bar starts over together with the timer.
  const run = useRef({ messages, count: 0 });
  if (run.current.messages !== messages) run.current = { messages, count: run.current.count + 1 };
  useEffect(() => {
    if (!messages.length) return;
    const timer = window.setTimeout(() => close.current(), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [messages]);
  if (!messages.length) return null;
  return createPortal(<div className="lv-toast" role="alert">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19z" /><path d="M12 10v4.5M12 17.5h.01" /></svg>
    <div>
      <strong>Periksa lagi isianmu</strong>
      <ul>{messages.map((message) => <li key={message}>{message}</li>)}</ul>
    </div>
    <button type="button" aria-label="Tutup peringatan" onClick={onClose}>×</button>
    <i key={run.current.count} className="lv-toast-timer" style={{ animationDuration: `${TOAST_MS}ms` }} aria-hidden="true" />
  </div>, document.body);
}
