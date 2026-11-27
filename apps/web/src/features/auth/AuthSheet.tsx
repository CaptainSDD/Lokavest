import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import '@fontsource-variable/geist';
import { Logo } from '../site/Logo';
import './auth.css';

export function AuthSheet({ children }: { children: ReactNode }) {
  return (
    <main className="lokavest-auth">
      <div className="lokavest-auth-screen">
        <header className="lokavest-auth-header">
          <Link className="lokavest-auth-back" to="/" aria-label="Kembali ke beranda Lokavest">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12H4m6-6-6 6 6 6" /></svg>
          </Link>
          <Link className="lokavest-auth-brand" to="/" aria-label="Lokavest, ke beranda"><Logo /></Link>
        </header>
        {children}
      </div>
    </main>
  );
}
