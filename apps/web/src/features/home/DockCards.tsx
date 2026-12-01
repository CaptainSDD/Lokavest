import type { ReactNode } from 'react';
import { Donut } from './CostsResult';
import './costs-result.css';
import './dock-cards.css';

/** The result cards of the capital and review steps: the same card, donut and summary as the cost step. */

export type Slice = { label: string; value: number | null; color?: string };

export const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: Math.abs(value) > 0 && Math.abs(value) < 1 ? 4 : 0 }).format(value);

/** One card: title and status word, headline amount, donut of the coloured rows, then every row in text. */
export function RingCard({ title, badge, tone, headline, caption, ring, rows }: {
  title: string;
  badge: string;
  tone?: 'gain' | 'loss';
  headline: string;
  /** Says what the headline amount is. */
  caption?: string;
  ring: { label: string; amount: number; parts: { color: string; value: number }[] };
  rows: Slice[];
}) {
  return <section className={`cr-month${tone ? ` is-${tone}` : ''}`} aria-label={title}>
    <h3>{title}<span>{badge}</span></h3>
    <p className="cr-profit">{headline}{caption && <small>{caption}</small>}</p>
    <Donut parts={ring.parts} label={ring.label} amount={ring.amount} />
    <dl>{rows.map((row) => <div key={row.label}><dt>{row.color && <i style={{ background: row.color }} aria-hidden="true" />}{row.label}</dt><dd>{row.value === null ? 'Belum diisi' : money(row.value)}</dd></div>)}</dl>
  </section>;
}

export function DockResult({ id, title, note, tall = false, cards, children }: { id: string; title: string; note: string; tall?: boolean; cards: ReactNode; children: ReactNode }) {
  return <section className={`cr-result dc-result${tall ? ' is-tall' : ''}`} aria-labelledby={id}>
    <header><h2 id={id}>{title}</h2><p>{note}</p></header>
    <div className="cr-months" aria-live="polite" aria-atomic="true">{cards}</div>
    <div className="dc-summary">{children}</div>
  </section>;
}
