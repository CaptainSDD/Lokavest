import type { CashResult } from './cash-engine';
import { buildMetricCards } from './result-metrics';

export type ResultTab = 'ringkasan' | 'arus-kas' | 'kelayakan' | 'uji-tekanan' | 'asumsi';

const money = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

export default function ResultCards({ result, horizon, onOpen }: { result: CashResult; horizon: number; onOpen: () => void }) {
  const [payback, ...metrics] = buildMetricCards(result, horizon);
  return <div className="fsim-summary-metrics">
    <article className="fsim-summary-lead">
      <h2>Nanti untung atau rugi?</h2>
      <p>Balik modal · skenario moderat</p>
      <strong>{payback?.value}</strong>
      <p>{payback?.interpretation}</p>
      <button type="button" onClick={onOpen}>Lihat indikator kelayakan</button>
    </article>
    <dl>
      {metrics.map((metric) => <div key={metric.id}>
        <dt>{metric.label}</dt>
        <dd>{metric.value}{metric.available && <small className={`fsim-tone-${metric.tone}`}>{metric.chip}</small>}</dd>
      </div>)}
      <div><dt>Kas awal</dt><dd>{money.format(result.startingCash)}<small>Setelah investasi</small></dd></div>
    </dl>
  </div>;
}
