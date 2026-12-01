import type { CashResult } from './cash-engine';
import { buildMetricCards, type MetricCardSpec } from './result-metrics';
import CashChart from './CashChart';

export type ResultTab = 'ringkasan' | 'arus-kas' | 'kelayakan' | 'uji-tekanan' | 'asumsi';

const money = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const people = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

/** Status pill: the wording carries the meaning, the dot only reinforces it. */
function Chip({ metric }: { metric: MetricCardSpec }) {
  return metric.available ? <span className={`rx-chip is-${metric.tone}`}>{metric.chip}</span> : null;
}

/**
 * The summary only answers what a first-time owner asks: when does my money come back, is it safe,
 * and what is left. Every other indicator lives in the "Layak atau tidak" tab.
 */
export default function ResultCards({ result, horizon, customers, onOpen }: { result: CashResult; horizon: number; customers: number; onOpen: () => void }) {
  const [payback, , cashOut] = buildMetricCards(result, horizon);
  if (!payback || !cashOut) return null;
  const needed = result.breakEvenCustomers;
  const expected = Math.round(customers);
  const spare = needed === null ? null : expected - needed;
  const scale = Math.max(1, expected, needed ?? 0);
  const risk = Math.round(result.depletedProbability * 100);
  const last = result.months[result.months.length - 1]!;
  const headline = !payback.available ? 'Tidak ada modal yang perlu kembali'
    : result.medianPayback === null ? `Belum kembali dalam ${horizon} bulan` : `Bulan ke-${result.medianPayback}`;
  return <div className="rx-summary">
    <section className="rx-answer" aria-labelledby="rx-answer-title">
      <h2 id="rx-answer-title">Kapan modalmu kembali?</h2>
      <p className="rx-answer-value"><strong>{headline}</strong></p>
      {payback.rows && <dl className="rx-scenarios">{payback.rows.map((row) => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>}
    </section>

    <div className="rx-keys">
      <article className="rx-card">
        <h3>Pembeli per hari</h3>
        {needed === null ? <p className="rx-value">Harga jual terlalu murah</p> : <>
          <p className="rx-value">{spare! >= 0 ? 'Cukup' : `Kurang ${people.format(-spare!)} orang`}</p>
          <dl className="rx-compare">
            <div><dt>Perkiraanmu</dt><dd>{people.format(expected)} orang</dd><i aria-hidden="true"><b className="is-yours" style={{ width: `${expected / scale * 100}%` }} /></i></div>
            <div><dt>Paling sedikit</dt><dd>{people.format(needed)} orang</dd><i aria-hidden="true"><b style={{ width: `${needed / scale * 100}%` }} /></i></div>
          </dl>
        </>}
      </article>
      <article className="rx-card">
        <h3>Risiko uang habis<Chip metric={cashOut} /></h3>
        <p className="rx-value">{risk} dari 100</p>
        {/* One square per 1%, so the share is something you can count rather than a percentage to interpret. */}
        <span className={`rx-dots is-${cashOut.tone}`} aria-hidden="true">{Array.from({ length: 100 }, (_, i) => <i key={i} className={i < risk ? 'is-on' : undefined} />)}</span>
        <p>Dari 100 kemungkinan, {risk} membuat uangmu minus.</p>
      </article>
      <article className="rx-card">
        <h3>Sisa uang saat buka</h3>
        <p className="rx-value">{money.format(result.startingCash)}</p>
        <p>Ini cadanganmu kalau penjualan sedang sepi.</p>
      </article>
    </div>

    <section className="rx-projection fsim-chart-section" aria-labelledby="rx-projection-title">
      <div className="rx-projection-heading">
        <div><h2 id="rx-projection-title">Perkiraan uang tunai</h2><p>Perubahan saldo dari bulan buka sampai bulan ke-{horizon}.</p></div>
        <button type="button" onClick={onOpen}>Lihat per bulan</button>
      </div>
      <ul className="fsim-legend" aria-label="Keterangan garis grafik">
        <li><i className="is-p10" />Kalau kurang laku</li><li><i />Biasanya</li><li><i className="is-p90" />Kalau laris</li>
      </ul>
      <CashChart months={result.months} selected={horizon} height={220} animate />
      <p className="rx-projection-note">Di atas garis nol berarti masih ada uang tunai. Area berwarna menunjukkan rentang perkiraan, bukan hasil terburuk dan terbaik.</p>
    </section>

    <section className="rx-end" aria-labelledby="rx-end-title">
      <h2 id="rx-end-title">Uangmu setelah {horizon} bulan</h2>
      <dl>
        <div><dt>Kalau kurang laku</dt><dd>{money.format(last.p10)}</dd></div>
        <div className="is-main"><dt>Biasanya</dt><dd>{money.format(last.p50)}</dd></div>
        <div><dt>Kalau laris</dt><dd>{money.format(last.p90)}</dd></div>
      </dl>
      <button type="button" onClick={onOpen}>Lihat penilaian lengkap</button>
    </section>
  </div>;
}
