import type { CashMonth } from './cash-engine';

type Props = { month: number; values: CashMonth; openingCash: number; hasInstallment: boolean; money: (value: number) => string };

const OUTCOMES = [
  { key: 'p10', name: 'Kalau kurang laku', meaning: 'Pegangan untuk berjaga-jaga. Hanya sekitar 10 dari 100 percobaan yang berakhir di bawah angka ini.' },
  { key: 'p50', name: 'Biasanya', meaning: 'Titik tengahnya. Separuh percobaan berakhir di atas angka ini, separuh lagi di bawahnya.' },
  { key: 'p90', name: 'Kalau laris', meaning: 'Gambaran saat ramai. Hanya sekitar 10 dari 100 percobaan yang bisa melewati angka ini.' },
] as const;

/** One chosen month, told in words: what the money is, how far it moved since opening day, and how to read each outcome. */
export default function MonthReading({ month, values, openingCash, hasInstallment, money }: Props) {
  const change = (value: number) => {
    // Rounded to whole rupiah first, so a difference too small to show is never called a rise or a fall.
    const difference = Math.round(value - openingCash);
    if (value < 0) return `Uangnya sudah habis, perlu tambahan sekitar ${money(-value)}.`;
    if (difference === 0) return 'Masih sama seperti saat buka.';
    return `${difference > 0 ? 'Bertambah' : 'Berkurang'} ${money(Math.abs(difference))} sejak buka.`;
  };
  return <>
    <p className="fsim-percentiles">{month === 0
      ? <>Ini <strong>hari pertama buka</strong>. Belum ada penjualan, jadi uang di tanganmu sama untuk ketiga keadaan. Geser ke kanan dan lihat ceritanya berjalan.</>
      : <>Bayangkan sudah <strong>akhir bulan ke-{month}</strong>. Kira-kira segini uang tunai di tanganmu, setelah membayar biaya bahan{hasInstallment ? ', biaya rutin, dan cicilan' : ' dan biaya rutin'}. Saat buka kamu mulai dengan {money(openingCash)}, dan angka ini terkumpul sejak hari itu, <strong>bukan untung satu bulan saja</strong>.</>}</p>
    {/* Not atomic: while the slider moves, a screen reader hears only what changed, not the explanations again. */}
    <dl className="fsim-inspector" aria-live="polite" aria-atomic="false">{OUTCOMES.map((outcome) => <div key={outcome.key}>
      <dt>{outcome.name}</dt>
      <dd>{money(values[outcome.key])}</dd>
      {month > 0 && <><dd className="fsim-change">{change(values[outcome.key])}</dd><dd className="fsim-meaning">{outcome.meaning}</dd></>}
    </div>)}</dl>
    <p className="fsim-percentiles">Dari mana “percobaan” itu? Kami menghitung usahamu berkali-kali dengan jumlah pembeli dan harga yang naik turun. “Kalau kurang laku” dan “Kalau laris” bukan batas paling buruk atau paling baik, jadi hasil nyata masih bisa berada di luar keduanya. Pajak belum dihitung.</p>
  </>;
}
