import { StatCard } from '../../components/StatCard';
import { CardIcon } from './ReportCard';
import type { CashResult } from './cash-engine';
import { buildMetricCards, type MetricCardSpec } from './result-metrics';

/** Same pictures as the Ringkasan cards where the subject is the same. */
const ICON_BY_METRIC = { payback: 'clock', 'break-even': 'people', 'cash-out': 'alert', roi: 'trend', 'profit-margin': 'pie', 'margin-of-safety': 'shield' } as const satisfies Record<MetricCardSpec['id'], string>;

/** On screen all six cards share one anatomy, so the payback table becomes the card's one sentence, and only when the scenarios differ. */
function scenarioLine(rows?: { label: string; value: string }[]) {
  const [low, mid, high] = rows ?? [];
  if (!low || !mid || !high || (low.value === mid.value && high.value === mid.value)) return undefined;
  return `Itu biasanya. Kalau kurang laku: ${low.value.toLowerCase()}. Kalau laris: ${high.value.toLowerCase()}.`;
}

/** The six US-10 indicators for one simulation result. */
export default function MetricCards({ result, horizon }: { result: CashResult; horizon: number }) {
  return <section aria-labelledby="metric-cards-heading">
    <h2 id="metric-cards-heading">Layak atau tidak?</h2>
    <p className="fsim-metrics-intro">Tekan ikon info di tiap kartu untuk tahu artinya.</p>
    <div className="stat-card-grid">{buildMetricCards(result, horizon).map((c) => <StatCard key={c.id} icon={<CardIcon name={ICON_BY_METRIC[c.id]} />} label={c.label} value={c.value} tooltip={c.tooltip} interpretation={scenarioLine(c.rows) ?? c.interpretation} chip={c.chip} tone={c.tone} unavailable={!c.available} />)}</div>
  </section>;
}
