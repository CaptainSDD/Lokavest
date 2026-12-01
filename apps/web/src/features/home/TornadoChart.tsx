import type { SensitivityBar } from '@framing/scoring';

/**
 * What moves the payback month most, as a short numbered table instead of a tornado chart:
 * for each input, the month when it is 20% worse and when it is 20% better.
 * Bars arrive already sorted, largest swing first. Only months that differ from today's are emphasised.
 */
export default function TornadoChart({ bars, horizon, base }: { bars: SensitivityBar[]; horizon: number; base: number | null }) {
  // A month on its own reads like a date, so an unchanged one says that nothing moves.
  const cell = (value: number | null, kind: 'is-worse' | 'is-better') => {
    const month = value === null ? `lebih dari ${horizon} bulan` : `bulan ${value}`;
    return <td className={value === base ? 'is-same' : kind}>{value === base ? `Tetap ${month}` : month.charAt(0).toUpperCase() + month.slice(1)}</td>;
  };
  return <table className="fx-table">
    <thead><tr><th scope="col">Angka yang meleset</th><th scope="col" className="is-worse">Memburuk 20%, modal kembali</th><th scope="col" className="is-better">Membaik 20%, modal kembali</th></tr></thead>
    <tbody>{bars.map((bar, index) => <tr key={bar.id}>
      <th scope="row"><span className="fx-number" aria-hidden="true">{index + 1}</span>{bar.label}</th>
      {cell(bar.worse, 'is-worse')}
      {cell(bar.better, 'is-better')}
    </tr>)}</tbody>
  </table>;
}
