import { StatCard } from '../../components/StatCard';
import type { CashResult } from './cash-engine';
import { buildMetricCards } from './result-metrics';

/** The six US-10 indicators for one simulation result. */
export default function MetricCards({ result, horizon }: { result: CashResult; horizon: number }) {
  return <section aria-labelledby="metric-cards-heading">
    <h2 id="metric-cards-heading">Ringkasan indikator</h2>
    <p className="fsim-metrics-intro">Nilai utama memakai skenario moderat (P50). Semua angka adalah estimasi berdasarkan asumsi, bukan jaminan hasil usaha.</p>
    <div className="stat-card-grid">{buildMetricCards(result, horizon).map((c) => <StatCard key={c.id} label={c.label} value={c.value} tooltip={c.tooltip} interpretation={c.interpretation} chip={c.chip} tone={c.tone} unavailable={!c.available} rows={c.rows} note={c.note} />)}</div>
  </section>;
}
