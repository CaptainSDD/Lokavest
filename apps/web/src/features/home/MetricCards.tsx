import { StatCard } from '../../components/StatCard';
import { CardIcon } from './ReportCard';
import type { CashResult } from './cash-engine';
import { buildMetricCards, type MetricCardSpec } from './result-metrics';

/** Same pictures as the Ringkasan cards where the subject is the same. */
const ICON_BY_METRIC = { payback: 'clock', 'break-even': 'people', 'cash-out': 'alert', roi: 'trend', 'profit-margin': 'pie', 'margin-of-safety': 'shield' } as const satisfies Record<MetricCardSpec['id'], string>;

/** On screen all six cards share one anatomy, so the payback table becomes a closing sentence, and only for the scenarios that differ. */
function scenarioLine(rows?: { label: string; value: string }[]) {
  const [low, mid, high] = rows ?? [];
  if (!low || !mid || !high) return '';
  const later = (value: string) => value.toLowerCase().replace(/^bulan (\d+)$/, 'bulan ke-$1');
  return [
    low.value !== mid.value ? ' Dalam kondisi konservatif, waktu balik modal menjadi ' + later(low.value) + '.' : '',
    high.value !== mid.value ? ' Dalam kondisi optimistis, waktu balik modal menjadi ' + later(high.value) + '.' : '',
  ].join('');
}

/** The six US-10 indicators for one simulation result. */
export default function MetricCards({ result, horizon }: { result: CashResult; horizon: number }) {
  return <section aria-labelledby="metric-cards-heading">
    <h2 id="metric-cards-heading">Analisis Kelayakan Finansial</h2>
    <p className="fsim-metrics-intro">Kenali potensi keuntungan, waktu balik modal, dan risiko finansial usahamu. Klik ikon informasi untuk mengetahui arti setiap indikator.</p>
    <div className="stat-card-grid">{buildMetricCards(result, horizon).map((c) => <StatCard key={c.id} icon={<CardIcon name={ICON_BY_METRIC[c.id]} />} label={c.label} subtitle={c.english} value={c.value} tooltip={c.tooltip} interpretation={c.interpretation + scenarioLine(c.rows)} chip={c.chip} tone={c.tone} unavailable={!c.available} />)}</div>
  </section>;
}
