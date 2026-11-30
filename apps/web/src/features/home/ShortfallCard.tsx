import type { ReactNode } from 'react';
import './shortfall-card.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);

/** Rounded up, so the headline never asks for less than is actually missing. */
export function shortAmount(value: number) {
  return value < 1_000_000 ? money(value) : `Rp${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(Math.ceil(value / 100_000) / 10)} juta`;
}

/** Money ready is less than the cost of opening: says how much, shows how far along, and offers the way out. */
export function ShortfallCard({ total, investment, children, id }: { total: number; investment: number; children: ReactNode; id?: string }) {
  const percent = Math.floor(total / investment * 100);
  return <section className="sf-card" id={id} aria-label="Modal belum cukup">
    <svg className="sf-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19z" /><path d="M12 10v4.5M12 17.5h.01" /></svg>
    <div className="sf-body">
      <h2>Uang masih kurang {shortAmount(investment - total)}</h2>
      <p>Tepatnya {money(investment - total)} untuk biaya sebelum buka.</p>
      <div className="sf-bar" aria-hidden="true"><i style={{ width: `${percent}%` }} /></div>
      <p>Terkumpul {money(total)} dari {money(investment)} ({percent}%)</p>
      <div className="sf-actions">{children}</div>
    </div>
  </section>;
}
