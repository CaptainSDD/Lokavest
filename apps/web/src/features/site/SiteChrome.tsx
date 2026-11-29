import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WaveCanvas } from './canvases';
import { Logo } from './Logo';
import { Shuffle } from './motion';

export { Logo };

export type NavItem = { id: string; label: string };

export function Arrow() {
  return <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.2 10h11.6M10.8 15l5-5-5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

const AUTH = [{ label: 'Masuk', to: '/login' }, { label: 'Daftar', to: '/signup' }] as const;

/** Swaps Masuk ↔ Daftar on a timer; the link target follows the label. Paused while hovered or focused. */
export function AuthSwap({ every = 3000, tone = 'brand' }: { every?: number; tone?: 'brand' | 'outline' }) {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (hovered) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % AUTH.length), every);
    return () => window.clearInterval(timer);
  }, [hovered, every]);
  const current = AUTH[index]!;
  return <Link className={`lv-btn-arrow is-${tone} lv-auth-swap`} to={current.to} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocus={() => setHovered(true)} onBlur={() => setHovered(false)}>
    <span className="lv-btn-label"><Shuffle text={current.label.toUpperCase()} run={index} /></span><span className="lv-btn-cell"><Arrow /></span>
  </Link>;
}

export function SiteHeader({ items, active }: { items: NavItem[]; active: string | null }) {
  const [open, setOpen] = useState(false);
  return <header className="lv-header">
    <div className="lv-header-bar">
      <a href="#beranda" className="lv-header-brand" aria-label="Lokavest, ke atas"><Logo /></a>
      <nav className={`lv-nav ${open ? 'is-open' : ''}`} aria-label="Bagian halaman">
        {items.map((item) => <a key={item.id} href={`#${item.id}`} className={`lv-tagbtn ${active === item.id ? 'is-active' : ''}`} aria-current={active === item.id ? 'location' : undefined} onClick={() => setOpen(false)}><Shuffle text={item.label} /></a>)}
      </nav>
      <div className="lv-header-actions">
        <button type="button" className="lv-tagbtn lv-menu-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'TUTUP' : 'MENU'}</button>
        <AuthSwap />
      </div>
    </div>
  </header>;
}

const FOOTER_PAGE = [['cara-kerja', 'Cara kerja'], ['coba', 'Coba'], ['fitur', 'Fitur'], ['istilah', 'Istilah'], ['tanya', 'Tanya']] as const;
const FOOTER_ACCOUNT = [['/login', 'Masuk'], ['/signup', 'Daftar'], ['/mulai', 'Mulai simulasi']] as const;

/**
 * Highseat-style link columns that sit right under the last section, then the wave wordmark,
 * which stays pinned to the bottom of the screen behind the page (curtain): scrolling down
 * lifts the page off it, scrolling up covers it again. `active` = the link block is on screen.
 */
export function SiteFooter({ active }: { active: boolean }) {
  return <>
    <footer className="lv-footer" aria-labelledby="lv-footer-title">
      <h2 id="lv-footer-title" className="sr-only">Lokavest</h2>
      <div className="lv-footer-frame">
        <nav className="lv-footer-cols" aria-label="Tautan footer">
          <div><p>Halaman</p><ul>{FOOTER_PAGE.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ul></div>
          <div><p>Akun</p><ul>{FOOTER_ACCOUNT.map(([to, label]) => <li key={to}><Link to={to}>{label}</Link></li>)}</ul></div>
        </nav>
        <div className="lv-footer-row">
          <p>© 2026 Lokavest</p>
          <a href="#beranda" className="lv-tagbtn"><Shuffle text="KE ATAS" /></a>
        </div>
      </div>
    </footer>
    {/* A sibling of the footer, not a child: sticky needs the whole page as its containing block. */}
    <div className="lv-wave" aria-hidden="true"><div className="lv-wave-frame"><WaveCanvas active={active} /></div></div>
  </>;
}
