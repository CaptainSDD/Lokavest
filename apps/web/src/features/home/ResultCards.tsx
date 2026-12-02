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
    {([['Perkiraan pelanggan', expected, 'is-yours'], ['Target minimum', needed, '']] as const).map(([name, value, kind]) => <div key={name}><dt>{name}</dt><dd>{people.format(value)} orang/hari</dd><i aria-hidden="true"><b className={kind} style={{ width: `${value / total * 100}%` }} /></i></div>)}
  </dl>;
  return <>
    <span className="rx-people" aria-hidden="true">{Array.from({ length: total }, (_, i) => <svg key={i} className={i >= expected ? 'is-missing' : i >= needed ? 'is-spare' : undefined} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></svg>)}</span>
    <p className="rx-caption">Perkiraan pelanggan: <strong>{people.format(expected)} orang/hari</strong><br />Target minimum: <strong>{people.format(needed)} orang/hari</strong></p>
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
    { name: 'Jika penjualan rendah', month: result.payback.conservative },
    { name: 'Jika penjualan sesuai perkiraan', month: result.payback.moderate },
    { name: 'Jika penjualan tinggi', month: result.payback.optimistic },
  ];
  return <div className="rx-summary">
    <ReportCard wide icon="clock" title="Perkiraan waktu balik modal" line="Waktu yang dibutuhkan untuk mengembalikan investasi awal usaha.">
      <p className="rx-big">{headline}</p>
      {payback.available && <dl className="rx-timeline">{outcomes.map((item) => <div key={item.name} className={`${item.month === result.payback.moderate && item.name.includes('sesuai') ? 'is-main' : ''}${item.month === null ? ' is-never' : ''}`}>
        <dt>{item.name}</dt>
        <dd>{item.month === null ? `Belum dalam ${horizon} bulan` : `Bulan ${item.month}`}</dd>
        {/* The bar is the wait: shorter is sooner. A dashed bar means the money has not come back at all. */}
        <i aria-hidden="true"><b style={{ width: `${item.month === null ? 100 : Math.max(3, item.month / horizon * 100)}%` }} /></i>
      </div>)}</dl>}
    </ReportCard>

    <ReportCard icon="people" title="Target pelanggan harian" line="Jumlah pelanggan yang dibutuhkan setiap hari agar pendapatan dapat menutup biaya usaha.">
      {needed === null ? <p className="rx-big">Harga jual terlalu murah</p> : <>
        <p className="rx-big">{spare! >= 0 ? 'Target terpenuhi' : `Target belum terpenuhi, kurang ${people.format(-spare!)} orang/hari`}</p>
        <Buyers expected={expected} needed={needed} />
      </>}
    </ReportCard>

    <ReportCard icon="alert" title="Risiko kehabisan kas" line="Peluang usaha mengalami kekurangan dana untuk memenuhi pengeluaran selama periode simulasi." chip={<Chip metric={cashOut} />}>
      <p className="rx-big">{risk}%</p>
      {/* One square per 1%, so the share is something you can count rather than a percentage to interpret. */}
      <span className={`rx-dots is-${cashOut.tone}`} aria-hidden="true">{Array.from({ length: 100 }, (_, i) => <i key={i} className={i < risk ? 'is-on' : undefined} />)}</span>
      <p className="rx-caption">{risk === 0 ? 'Tidak ada hasil simulasi yang menunjukkan saldo kas negatif pada akhir bulan.' : `${risk} dari 100 hasil simulasi menunjukkan saldo kas negatif pada akhir bulan.`}</p>
    </ReportCard>

    <ReportCard icon="wallet" title="Sisa modal setelah membuka usaha" line="Dana yang tersedia untuk menjalankan usaha setelah seluruh biaya awal dibayarkan.">
      <p className="rx-big">{money.format(result.startingCash)}</p>
      <span className="rx-split" aria-hidden="true"><b style={{ width: `${used}%` }} /></span>
      <dl className="rx-keyed">
        <div className="is-used"><dt>Biaya investasi awal</dt><dd>{money.format(result.investment)}</dd></div>
        <div className="is-left"><dt>Sisa modal</dt><dd>{money.format(cash)}</dd></div>
      </dl>
    </ReportCard>

    <ReportCard icon="chart" title={`Perkiraan saldo kas setelah ${horizon} bulan`} line="Perkiraan dana yang tersisa dalam berbagai kondisi usaha. Saldo di bawah Rp0 menunjukkan kekurangan dana.">
      <div className="rx-projection"><CashChart months={result.months} selected={horizon} height={200} animate /></div>
      <dl className="rx-keyed">
        <div className="is-p90"><dt>Kondisi optimistis</dt><dd>{money.format(last.p90)}</dd></div>
        <div className="is-p50"><dt>Kondisi moderat</dt><dd>{money.format(last.p50)}</dd></div>
        <div className="is-p10"><dt>Kondisi konservatif</dt><dd>{money.format(last.p10)}</dd></div>
      </dl>
      <button type="button" className="rx-more" onClick={onOpenMonthly}>Lihat rincian bulanan</button>
    </ReportCard>
  </div>;
}
