import type { CashResult } from './cash-engine';
import { buildMetricCards, type MetricCardSpec } from './result-metrics';
import CashChart from './CashChart';
import ReportCard from './ReportCard';

export type ResultTab = 'ringkasan' | 'arus-kas' | 'kelayakan' | 'uji-tekanan' | 'asumsi';

const money = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const people = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
/** Above this many, one figure per buyer stops being countable, so two bars are shown instead. */
const MAX_FIGURES = 40;

/** Status pill: the wording carries the meaning, the dot only reinforces it. */
function Chip({ metric }: { metric: MetricCardSpec }) {
  return metric.available ? <span className={`rx-chip is-${metric.tone}`}>{metric.chip}</span> : null;
}

/** One figure per daily buyer: solid ones cover the minimum, green ones are spare, dashed ones are still missing. */
function Buyers({ expected, needed }: { expected: number; needed: number }) {
  const total = Math.max(expected, needed);
  if (total > MAX_FIGURES) return <dl className="rx-compare">
    {([['Perkiraanmu', expected, 'is-yours'], ['Paling sedikit', needed, '']] as const).map(([name, value, kind]) => <div key={name}><dt>{name}</dt><dd>{people.format(value)} orang</dd><i aria-hidden="true"><b className={kind} style={{ width: `${value / total * 100}%` }} /></i></div>)}
  </dl>;
  return <>
    <span className="rx-people" aria-hidden="true">{Array.from({ length: total }, (_, i) => <svg key={i} className={i >= expected ? 'is-missing' : i >= needed ? 'is-spare' : undefined} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></svg>)}</span>
    <p className="rx-caption">Perkiraanmu <strong>{people.format(expected)} orang</strong>, paling sedikit <strong>{people.format(needed)} orang</strong>.</p>
  </>;
}

/**
 * The summary only answers what a first-time owner asks: when does my money come back, is it safe,
 * and what is left. Every other indicator lives in the "Layak atau tidak" tab.
 */
export default function ResultCards({ result, horizon, customers, onOpenMonthly }: { result: CashResult; horizon: number; customers: number; onOpenMonthly: () => void }) {
  const [payback, , cashOut] = buildMetricCards(result, horizon);
  if (!payback || !cashOut) return null;
  const needed = result.breakEvenCustomers;
  const expected = Math.round(customers);
  const spare = needed === null ? null : expected - needed;
  const risk = Math.round(result.depletedProbability * 100);
  const last = result.months[result.months.length - 1]!;
  const cash = Math.max(0, result.startingCash);
  const funds = result.investment + cash;
  const used = funds > 0 ? result.investment / funds * 100 : 0;
  const headline = !payback.available ? 'Tidak ada modal yang perlu kembali'
    : result.medianPayback === null ? `Belum kembali dalam ${horizon} bulan` : `Bulan ke-${result.medianPayback}`;
  const outcomes = [
    { name: 'Kalau kurang laku', month: result.payback.conservative },
    { name: 'Biasanya', month: result.payback.moderate },
    { name: 'Kalau laris', month: result.payback.optimistic },
  ];
  return <div className="rx-summary">
    <ReportCard wide icon="clock" title="Kapan modalmu kembali?" line="Waktu sampai biaya buka usaha tertutup.">
      <p className="rx-big">{headline}</p>
      {payback.available && <dl className="rx-timeline">{outcomes.map((item) => <div key={item.name} className={`${item.name === 'Biasanya' ? 'is-main' : ''}${item.month === null ? ' is-never' : ''}`}>
        <dt>{item.name}</dt>
        <dd>{item.month === null ? `Belum dalam ${horizon} bulan` : `Bulan ${item.month}`}</dd>
        {/* The bar is the wait: shorter is sooner. A dashed bar means the money has not come back at all. */}
        <i aria-hidden="true"><b style={{ width: `${item.month === null ? 100 : Math.max(3, item.month / horizon * 100)}%` }} /></i>
      </div>)}</dl>}
    </ReportCard>

    <ReportCard icon="people" title="Pembeli per hari" line="Cukup atau tidak supaya usaha tidak rugi.">
      {needed === null ? <p className="rx-big">Harga jual terlalu murah</p> : <>
        <p className="rx-big">{spare! >= 0 ? 'Cukup' : `Kurang ${people.format(-spare!)} orang`}</p>
        <Buyers expected={expected} needed={needed} />
      </>}
    </ReportCard>

    <ReportCard icon="alert" title="Risiko uang habis" line={`Dari 100 kemungkinan, ${risk} membuat uangmu minus.`} chip={<Chip metric={cashOut} />}>
      <p className="rx-big">{risk} dari 100</p>
      {/* One square per 1%, so the share is something you can count rather than a percentage to interpret. */}
      <span className={`rx-dots is-${cashOut.tone}`} aria-hidden="true">{Array.from({ length: 100 }, (_, i) => <i key={i} className={i < risk ? 'is-on' : undefined} />)}</span>
    </ReportCard>

    <ReportCard icon="wallet" title="Sisa uang saat buka" line="Cadanganmu kalau penjualan sedang sepi.">
      <p className="rx-big">{money.format(result.startingCash)}</p>
      <span className="rx-split" aria-hidden="true"><b style={{ width: `${used}%` }} /></span>
      <dl className="rx-keyed">
        <div className="is-used"><dt>Dipakai untuk buka</dt><dd>{money.format(result.investment)}</dd></div>
        <div className="is-left"><dt>Sisa</dt><dd>{money.format(cash)}</dd></div>
      </dl>
    </ReportCard>

    <ReportCard icon="chart" title={`Uangmu setelah ${horizon} bulan`} line="Garis mendatar di angka 0 adalah batas uang habis.">
      <div className="rx-projection"><CashChart months={result.months} selected={horizon} height={200} animate /></div>
      <dl className="rx-keyed">
        <div className="is-p90"><dt>Kalau laris</dt><dd>{money.format(last.p90)}</dd></div>
        <div className="is-p50"><dt>Biasanya</dt><dd>{money.format(last.p50)}</dd></div>
        <div className="is-p10"><dt>Kalau kurang laku</dt><dd>{money.format(last.p10)}</dd></div>
      </dl>
      <button type="button" className="rx-more" onClick={onOpenMonthly}>Lihat per bulan</button>
    </ReportCard>
  </div>;
}
