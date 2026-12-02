import { Link } from 'react-router-dom';
import { useTween } from './tween';
import './costs-result.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const short = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', notation: 'compact', maximumFractionDigits: 1 }).format(value);

type Scenario = { revenue: number; hpp: number; fixed: number; profit: number };
/** `null` marks a cost whose boxes are still empty. */
type Month = { name: string; scenario: Scenario; hpp: number | null; fixed: number | null; done: boolean };

const RADIUS = 40;
const LENGTH = 2 * Math.PI * RADIUS;

/**
 * Where one month's incoming money goes. In profit, the full ring is the revenue (materials, running costs, profit);
 * at a loss the costs are larger than the revenue, so the ring shows the costs and the middle says how much is missing.
 * Decorative: the legend under it carries every number.
 */
export function Donut({ parts, label, amount }: { parts: { color: string; value: number }[]; label: string; amount: number }) {
  // Always three arcs in the same order, so the same elements stay in the DOM from step to step and slide to their new
  // size and colour instead of being drawn again.
  const shownAmount = useTween(amount);
  const slots = [0, 1, 2].map((i) => parts[i] ?? { color: '#E4ECF6', value: 0 });
  const total = slots.reduce((sum, part) => sum + part.value, 0);
  let start = 0;
  return <svg className="cr-donut" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r={RADIUS} className="cr-track" />
    {slots.map((part, i) => {
      const size = total > 0 ? part.value / total * LENGTH : 0;
      const arc = <circle key={i} className="cr-arc" cx="50" cy="50" r={RADIUS} stroke={part.color} strokeDasharray={`${size} ${LENGTH - size}`} strokeDashoffset={-start} transform="rotate(-90 50 50)" />;
      start += size;
      return arc;
    })}
    <text x="50" y="45" textAnchor="middle" className="cr-donut-label">{label}</text>
    <text x="50" y="61" textAnchor="middle" className="cr-donut-amount">{short(Math.round(shownAmount))}</text>
  </svg>;
}

function MonthCard({ name, scenario, hpp, fixed, done }: Month) {
  const loss = done && scenario.profit < 0;
  const parts = [
    { color: '#1B3769', value: hpp ?? 0 },
    { color: '#E3A13B', value: fixed ?? 0 },
    ...(done && !loss ? [{ color: '#1F8A70', value: scenario.profit }] : []),
  ];
  const row = (color: string, label: string, value: number | null) => <div><dt><i style={{ background: color }} aria-hidden="true" />{label}</dt><dd>{value === null ? 'Belum diisi' : money(value)}</dd></div>;
  return <section className={`cr-month${done ? loss ? ' is-loss' : ' is-gain' : ''}`} aria-label={name}>
    <h3>{name}<span>{done ? loss ? 'Rugi' : 'Untung' : 'Menunggu'}</span></h3>
    <p className="cr-profit">{done ? `${loss ? '−' : ''}${money(Math.abs(scenario.profit))}` : 'Belum dihitung'}</p>
    <Donut parts={done ? parts : []} label={loss ? 'Kurang' : 'Uang masuk'} amount={loss ? -scenario.profit : scenario.revenue} />
    <dl>
      <div><dt>Uang masuk</dt><dd>{money(scenario.revenue)}</dd></div>
      {row('#1B3769', 'Biaya bahan', hpp)}
      {row('#E3A13B', 'Biaya rutin', fixed)}
      {done && !loss && row('#1F8A70', 'Untung', scenario.profit)}
    </dl>
  </section>;
}

export function CostsResult({ months, investment, formula, salesPath }: { months: Month[]; investment: number | null; formula: string; salesPath: string }) {
  return <section className="cr-result" aria-labelledby="cost-summary-title">
    <header>
      <h2 id="cost-summary-title">Hasil per bulan</h2>
      <p>Sebelum dipotong cicilan dan pajak</p>
    </header>
    <div className="cr-months" aria-live="polite" aria-atomic="true">{months.map((month) => <MonthCard key={month.name} {...month} />)}</div>
    <div className="cr-summary">
      <p><span>Modal awal yang diperlukan</span><strong>{investment === null ? 'Belum diisi' : money(investment)}</strong></p>
      <p className="cr-formula">{formula}</p>
      <Link className="cr-edit" to={salesPath}>Ubah penjualan</Link>
    </div>
  </section>;
}
