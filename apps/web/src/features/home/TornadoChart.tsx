import { useId } from 'react';
import type { SensitivityBar } from '@framing/scoring';

/**
 * Tornado of payback month: for each assumption, how far the payback month moves
 * when it is 20% worse (red) or 20% better (green). "Not paid back" is drawn at
 * horizon + 1. Bars arrive already sorted, largest swing first.
 */
export default function TornadoChart({ bars, basePayback, horizon }: { bars: SensitivityBar[]; basePayback: number | null; horizon: number }) {
  const id = useId();
  const miss = horizon + 1;
  const at = (month: number | null) => month ?? miss;
  const width = 640, left = 150, right = 40, rowHeight = 44, top = 36, height = top + bars.length * rowHeight + 28;
  const x = (month: number) => left + (month / miss) * (width - left - right);
  const base = at(basePayback);
  const short = (month: number | null) => month === null ? `>${horizon}` : `${month}`;
  const long = (month: number | null) => month === null ? `belum dalam ${horizon} bulan` : `bulan ${month}`;
  const span = (a: number, b: number) => ({ x: x(Math.min(a, b)), width: Math.max(2, x(Math.max(a, b)) - x(Math.min(a, b))) });
  return <figure className="fstress-tornado">
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>Asumsi yang paling menggeser balik modal</title>
      <desc id={`${id}-desc`}>{bars.map((bar) => `${bar.label}: 20% lebih buruk ${long(bar.worse)}, 20% lebih baik ${long(bar.better)}`).join('. ')}. Angka lengkap ada di tabel di bawah grafik.</desc>
      {[0, Math.round(miss / 2), miss].map((month) => <text key={month} x={x(month)} y={height - 6} textAnchor="middle">{month === miss ? `>${horizon}` : `B${month}`}</text>)}
      {bars.map((bar, index) => {
        const y = top + index * rowHeight;
        const worse = at(bar.worse), better = at(bar.better);
        const w = span(worse, base), b = span(better, base);
        return <g key={bar.id}>
          <text x={left - 10} y={y + 24} textAnchor="end" className="fstress-label">{bar.label}</text>
          <rect x={b.x} y={y + 6} width={b.width} height={26} className="fstress-better" />
          <rect x={w.x} y={y + 6} width={w.width} height={26} className="fstress-worse" />
          <text x={x(better) + (better <= base ? -6 : 6)} y={y + 24} textAnchor={better <= base ? 'end' : 'start'} className="fstress-value">{short(bar.better)}</text>
          <text x={x(worse) + (worse >= base ? 6 : -6)} y={y + 24} textAnchor={worse >= base ? 'start' : 'end'} className="fstress-value">{short(bar.worse)}</text>
        </g>;
      })}
      <line x1={x(base)} x2={x(base)} y1={top - 8} y2={top + bars.length * rowHeight} className="fstress-base" />
      <text x={x(base)} y={top - 14} textAnchor="middle">Saat ini: {short(basePayback)}</text>
    </svg>
    <ul className="fsim-legend" aria-label="Keterangan tornado"><li><i className="is-p10" />20% lebih buruk</li><li><i className="is-p90" />20% lebih baik</li></ul>
    <details className="fsim-table"><summary>Lihat angka tornado</summary><div className="fsim-table-scroll" tabIndex={0} role="region" aria-label="Tabel sensitivitas balik modal"><table><caption>Bulan balik modal jika asumsi berubah 20%</caption><thead><tr><th scope="col">Asumsi</th><th scope="col">20% lebih buruk</th><th scope="col">20% lebih baik</th></tr></thead><tbody>{bars.map((bar) => <tr key={bar.id}><th scope="row">{bar.label}</th><td>{long(bar.worse)}</td><td>{long(bar.better)}</td></tr>)}</tbody></table></div></details>
  </figure>;
}
