import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import '@fontsource-variable/geist';
import { Logo } from '../site/Logo';
import { AuthVisual } from './AuthVisual';
import { NetworkBackground } from '../../components/NetworkBackground';
import './auth.css';

export function AuthSheet({ children, backTo, receipt = false }: { children: ReactNode; backTo?: string; receipt?: boolean }) {
  return (
    <main className="lokavest-auth">
      <NetworkBackground />
      <div className="lokavest-auth-layout">
      <div className="lokavest-auth-screen">
        <header className="lokavest-auth-header">
          <Link className="lokavest-auth-back" to={backTo ?? '/'} aria-label={backTo ? 'Kembali ke pilihan lokasi' : 'Kembali ke beranda Lokavest'}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12H4m6-6-6 6 6 6" /></svg>
          </Link>
          <Link className="lokavest-auth-brand" to="/" aria-label="Lokavest, ke beranda"><Logo /></Link>
        </header>
        {children}
      </div>
      <AuthVisual receipt={receipt} />
      </div>
    </main>
  );
}
