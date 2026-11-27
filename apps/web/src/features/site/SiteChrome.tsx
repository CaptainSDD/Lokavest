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

/** Swaps Masuk ↔ Daftar every 3 seconds; the link target follows the label. */
function AuthSwap() {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (hovered) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % AUTH.length), 3000);
    return () => window.clearInterval(timer);
  }, [hovered]);
  const current = AUTH[index]!;
  return <Link className="lv-btn-arrow is-brand lv-auth-swap" to={current.to} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocus={() => setHovered(true)} onBlur={() => setHovered(false)}>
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

export function SiteFooter({ active }: { active: boolean }) {
  return <footer className="lv-footer" aria-labelledby="lv-footer-title">
    <h2 id="lv-footer-title" className="sr-only">Lokavest</h2>
    <div className="lv-footer-frame">
      <div className="lv-footer-row">
        <p>© 2026 Lokavest · Kota Semarang</p>
        <a href="#beranda" aria-label="Lokavest, ke atas"><Logo size={24} /></a>
        <div className="lv-footer-links">
          <a href="#beranda" className="lv-tagbtn"><Shuffle text="KE ATAS" /></a>
          <Link to="/login" className="lv-tagbtn"><Shuffle text="MASUK" /></Link>
        </div>
      </div>
      <p className="lv-footer-note">Hasil Lokavest adalah perkiraan dari asumsi yang kamu isi, bukan jaminan untung. Tetap survei lokasi dan cek perizinan sebelum membuka usaha. Data peta © OpenStreetMap contributors (ODbL) dan Overture Maps.</p>
      <div className="lv-wave"><WaveCanvas active={active} /></div>
    </div>
  </footer>;
}
