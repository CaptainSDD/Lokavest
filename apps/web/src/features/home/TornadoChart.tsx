import type { SensitivityBar } from '@framing/scoring';

/**
 * What moves the payback month most, as a numbered list instead of a tornado chart:
 * for each input, the month when it is 20% worse and when it is 20% better.
 * Bars arrive already sorted, largest swing first.
 */
export default function TornadoChart({ bars, horizon }: { bars: SensitivityBar[]; horizon: number }) {
  const month = (value: number | null) => value === null ? `Belum dalam ${horizon} bulan` : `Bulan ${value}`;
  return <ol className="fx-list">
    {bars.map((bar, index) => <li key={bar.id}>
      <span className="fx-number" aria-hidden="true">{index + 1}</span>
      <h4>{bar.label}</h4>
      <dl>
        <div className="is-worse"><dt>20% lebih buruk</dt><dd>{month(bar.worse)}</dd></div>
        <div className="is-better"><dt>20% lebih baik</dt><dd>{month(bar.better)}</dd></div>
      </dl>
    </li>)}
  </ol>;
}
