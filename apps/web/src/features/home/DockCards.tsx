import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Tween } from './tween';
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
  headline: string | number;
  /** Says what the headline amount is. */
  caption?: string;
  ring: { label: string; amount: number; parts: { color: string; value: number }[] };
  rows: Slice[];
}) {
  return <section className={`cr-month${tone ? ` is-${tone}` : ''}`} aria-label={title}>
    <h3>{title}<span>{badge}</span></h3>
    <p className="cr-profit">{typeof headline === 'number' ? <Tween value={headline} format={(n) => `${n < 0 ? '−' : ''}${money(Math.abs(n))}`} /> : headline}{caption && <small>{caption}</small>}</p>
    <Donut parts={ring.parts} label={ring.label} amount={ring.amount} />
    <dl>{rows.map((row, i) => <div key={i}><dt>{row.color && <i style={{ background: row.color }} aria-hidden="true" />}{row.label}</dt><dd>{row.value === null ? 'Belum diisi' : <Tween value={row.value} format={money} />}</dd></div>)}</dl>
  </section>;
}

export function DockResult({ id, title, note, tall = false, cards, children }: { id: string; title: string; note: string; tall?: boolean; cards: ReactNode; children: ReactNode }) {
  return <section className={`cr-result dc-result${tall ? ' is-tall' : ''}`} aria-labelledby={id}>
    <header><h2 id={id}>{title}</h2><p>{note}</p></header>
    <div className="cr-months" aria-live="polite" aria-atomic="true">{cards}</div>
    <div className="dc-summary">{children}</div>
  </section>;
}

/* ---- One result dock for the whole run of steps -------------------------------------------------------------------------
   The steps no longer draw their own cards beside the map. Each publishes plain data, and this one component draws it, so the
   cards, the donuts and their sizes stay where they are from step to step and only the numbers, labels and arcs change. */

export type RingCardData = {
  title: string; badge: string; tone?: 'gain' | 'loss'; headline: string | number; caption?: string;
  ring: { label: string; amount: number; parts: { color: string; value: number }[] };
  rows: Slice[];
};
export type DockSummary =
  | { kind: 'cost'; investment: number | null; formula: string; salesPath: string }
  | { kind: 'loan'; usesLoan: boolean; ready: boolean; months: number; installment: number; principal: number; interest: number; total: number; costsExample: boolean }
  | { kind: 'review'; remainder: number; total: number; investment: number; installment: boolean; verdict: 'none' | 'busyNeg' | 'quietNeg' | 'zero'; quietAmount: number };
export type DockData = { id: string; title: string; note: string; cards: RingCardData[]; summary: DockSummary };

const DockPublish = createContext<(data: DockData | null) => void>(() => {});
export const DockProvider = DockPublish.Provider;

/** Renders nothing: lets a step publish its cards from below its early returns, where a hook may not be called. */
export function DockPublisher({ data }: { data: DockData | null }) {
  useDockData(data);
  return null;
}

/** A step calls this with its cards; `null` when the cards are drawn inline (phones). */
export function useDockData(data: DockData | null) {
  const publish = useContext(DockPublish);
  const key = JSON.stringify(data);
  useEffect(() => { publish(data); }, [key]);
}

export function RingDock({ data, base }: { data: DockData; base: string }) {
  const s = data.summary;
  const to = (route: string, label: string) => <Link to={`${base}/${route}`}>{label}</Link>;
  return <section className="cr-result dc-result" aria-labelledby={data.id}>
    <header><h2 id={data.id}>{data.title}</h2><p>{data.note}</p></header>
    <div className="cr-months" aria-live="polite" aria-atomic="true">{data.cards.map((card, i) => <RingCard key={i} {...card} />)}</div>
    <div className={`dc-summary${s.kind === 'cost' ? ' cr-summary' : ''}`}>
      {s.kind === 'cost' && <>
        <p><span>Modal awal yang diperlukan</span><strong>{s.investment === null ? 'Belum diisi' : <Tween value={s.investment} format={money} />}</strong></p>
        <p className="cr-formula">{s.formula}</p>
        <Link className="cr-edit" to={s.salesPath}>Ubah penjualan</Link>
      </>}
      {s.kind === 'loan' && <>
        {!s.usesLoan ? <p className="dc-loan-none"><strong>Tanpa cicilan</strong>Kamu tidak memakai pinjaman.</p>
          : !s.ready ? <p className="dc-loan-none"><strong>Cicilan belum dihitung</strong>Lengkapi data pinjaman.</p>
            : <div className="dc-loan">
              <p className="dc-loan-head"><span>Cicilan per bulan</span><strong><Tween value={s.installment} format={money} /></strong></p>
              <dl>
                <div><dt>Pinjaman</dt><dd><Tween value={s.principal} format={money} /></dd></div>
                <div><dt>Bunga</dt><dd><Tween value={s.interest} format={money} /></dd></div>
                <div><dt>Total dikembalikan</dt><dd><Tween value={s.total} format={money} /></dd></div>
              </dl>
              <p className="dc-quiet">Bunga dihitung dari sisa pinjaman.</p>
            </div>}
        {s.costsExample && <p className="dc-quiet">Biayamu berawal dari angka sementara.</p>}
      </>}
      {s.kind === 'review' && <>
        <dl>
          <div><dt>{s.remainder < 0 ? 'Uang masih kurang' : 'Sisa modal'}</dt><dd><Tween value={Math.abs(s.remainder)} format={money} /></dd></div>
          <div><dt>Modal disiapkan</dt><dd><Tween value={s.total} format={money} /></dd></div>
          <div><dt>Biaya sebelum buka</dt><dd><Tween value={s.investment} format={money} /></dd></div>
        </dl>
        {s.verdict === 'busyNeg' && <p className="fr-verdict is-bad">Saat sepi maupun ramai, uangmu berkurang tiap bulan. Cek {to('penjualan', 'penjualan')} dan {to('biaya', 'biaya')}.</p>}
        {s.verdict === 'quietNeg' && <p className="fr-verdict is-bad">Saat ramai uangmu bertambah, tapi saat sepi berkurang {money(s.quietAmount)} per bulan. Cek {to('penjualan', 'penjualan')} dan {to('biaya', 'biaya')}.</p>}
        {s.verdict === 'zero' && <p className="fr-verdict is-bad">Uangmu bertambah tiap bulan, tapi semua uangmu terpakai untuk buka, jadi tidak ada cadangan. Cek {to('modal', 'modal')}.</p>}
        <p className="dc-quiet">{s.installment ? 'Sudah termasuk cicilan. Belum dikurangi pajak.' : 'Belum dikurangi pajak.'}</p>
      </>}
    </div>
  </section>;
}
