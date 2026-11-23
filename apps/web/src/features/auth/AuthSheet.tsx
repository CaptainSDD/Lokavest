import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './auth.css';

export function AuthSheet({ children }: { children: ReactNode }) {
  return (
    <main className="framing-auth">
      <div className="framing-auth-screen">
        <header className="framing-auth-header">
          <Link className="framing-auth-back" to="/onboarding" aria-label="Kembali ke perkenalan Framing">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12H4m6-6-6 6 6 6" /></svg>
          </Link>
          <span className="framing-auth-brand">Framing<span aria-hidden="true">.</span></span>
        </header>
        {children}
      </div>
    </main>
  );
}
