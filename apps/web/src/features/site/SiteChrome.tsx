import { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { newPlanEntry } from '../home/plan-entry';
import { WaveCanvas } from './canvases';
import { Logo } from './Logo';
import { Shuffle } from './motion';

export { Logo };

export type NavItem = { id: string; label: string };

export function Arrow() {
  return <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.2 10h11.6M10.8 15l5-5-5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function SiteHeader({ items, active }: { items: NavItem[]; active: string | null }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const navId = useId();
  return <header className="lv-header" onKeyDown={(event) => {
    if (event.key !== 'Escape' || !open || !menu.current?.offsetHeight) return;
    setOpen(false);
    menu.current.focus();
  }}>
    <div className="lv-header-bar">
      <a href="#beranda" className="lv-header-brand" aria-label="Lokavest, ke atas"><Logo /></a>
      <button ref={menu} type="button" className="lv-menu-btn" aria-expanded={open} aria-controls={navId} onClick={() => setOpen(!open)}>{open ? 'Tutup' : 'Menu'}</button>
      <nav id={navId} className={`lv-nav ${open ? 'is-open' : ''}`} aria-label="Bagian halaman">
        {items.map((item) => <a key={item.id} href={`#${item.id}`} aria-current={active === item.id ? 'location' : undefined} onClick={() => setOpen(false)}><span>{item.label}</span></a>)}
      </nav>
      <Link className="lv-sign-in" to="/login">Masuk</Link>
    </div>
  </header>;
}

const FOOTER_PAGE = [['cara-kerja', 'Cara kerja'], ['coba', 'Coba contoh'], ['fitur', 'Fitur'], ['istilah', 'Istilah'], ['tanya', 'Tanya jawab']] as const;
const FOOTER_ACCOUNT = [['/login', 'Masuk'], [newPlanEntry, 'Mulai rencana usaha']] as const;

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
