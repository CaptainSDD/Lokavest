import { CASH_PATHS, type CashMonth } from './cash-engine';

type Props = { month: number; values: CashMonth; openingCash: number; hasInstallment: boolean; money: (value: number) => string };

/** `short` is what each card says; `meaning` is the fuller description, kept in the dropdown so nothing is lost. */
const OUTCOMES = [
  { key: 'p10', name: 'Skenario konservatif (P10)', short: 'Sekitar 10% hasil simulasi lebih rendah dari angka ini.', meaning: 'Gambaran kondisi keuangan yang kurang menguntungkan. Sekitar 10% hasil simulasi memiliki saldo kas di bawah angka ini.' },
  { key: 'p50', name: 'Skenario moderat (P50)', short: 'Separuh hasil simulasi di atas angka ini, separuh di bawahnya.', meaning: 'Gambaran tengah dari seluruh hasil simulasi. Sekitar 50% hasil berada di atas angka ini dan 50% lainnya berada di bawahnya.' },
  { key: 'p90', name: 'Skenario optimistis (P90)', short: 'Sekitar 10% hasil simulasi lebih tinggi dari angka ini.', meaning: 'Gambaran kondisi keuangan yang lebih menguntungkan. Sekitar 10% hasil simulasi memiliki saldo kas di atas angka ini.' },
] as const;

/** One chosen month: what the money is, how far each outcome moved from opening day, and a closed dropdown for the longer explanations. */
export default function MonthReading({ month, values, openingCash, hasInstallment, money }: Props) {
  const change = (value: number): { text: string; tone: 'up' | 'down' | 'flat' } => {
    // Rounded to whole rupiah first, so a difference too small to show is never called a rise or a fall.
    const difference = Math.round(value - openingCash);
    if (value < 0) return { text: `Saldo habis, perlu tambahan dana sekitar ${money(-value)}`, tone: 'down' };
    if (difference === 0) return { text: 'Sama dengan saldo awal', tone: 'flat' };
    return { text: `${difference > 0 ? 'Naik' : 'Turun'} ${money(Math.abs(difference))} dari saldo awal`, tone: difference > 0 ? 'up' : 'down' };
  };
  return <>
    <p className="fsim-percentiles">{month === 0
      ? <>Ini <strong>saldo awal</strong> saat usaha baru dibuka, jadi angkanya sama untuk ketiga skenario. Geser ke kanan untuk melihat perubahannya.</>
      : <>Perkiraan saldo kas di <strong>akhir bulan ke-{month}</strong>. Ini total dana yang tersedia (termasuk saldo awal {money(openingCash)}), <strong>bukan untung satu bulan</strong>.</>}</p>
    {/* Not atomic: while the slider moves, a screen reader hears only what changed, not the explanations again. */}
    <dl className="fsim-inspector" aria-live="polite" aria-atomic="false">{OUTCOMES.map((outcome) => {
      const moved = change(values[outcome.key]);
      return <div key={outcome.key}>
        <dt>{outcome.name}</dt>
        <dd>{money(values[outcome.key])}</dd>
        {month > 0 && <><dd className={'fsim-change is-' + moved.tone}>{moved.text}</dd><dd className="fsim-meaning">{outcome.short}</dd></>}
      </div>;
    })}</dl>
    {/* The longer explanations wait behind one closed line instead of sitting under every reading. */}
    <details className="fsim-how"><summary>Arti tiap skenario dan cara menghitungnya</summary>
      <ul>{OUTCOMES.map((outcome) => <li key={outcome.key}><strong>{outcome.name}:</strong> {outcome.meaning}</li>)}</ul>
      <p className="fsim-percentiles">Saldo dihitung dari seluruh pemasukan dan pengeluaran usaha{hasInstallment ? ', termasuk angsuran pinjaman' : ''}. Lokavest menjalankan {CASH_PATHS.toLocaleString('id-ID')} simulasi dengan variasi jumlah pelanggan dan nilai transaksi untuk menggambarkan berbagai kemungkinan kondisi keuangan usaha. Ketiga skenario merupakan hasil estimasi, bukan batas terendah atau tertinggi yang dapat terjadi. Hasil aktual dapat berbeda dan perhitungan belum mencakup pajak.</p>
    </details>
  </>;
}
