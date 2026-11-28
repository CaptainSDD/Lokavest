import { StatCard } from '../../components/StatCard';
import { stressMetricRows, type StressView } from './stress-view';
import TornadoChart from './TornadoChart';
import './stress-panel.css';

const TIPS: Record<string, string> = {
  'sales-30': 'Jumlah pelanggan dikalikan 0,7 dari angka yang sedang kamu uji. Seed simulasi sama dengan hasil utama, jadi perbedaannya murni karena tekanan ini.',
  'fixed-20': 'Seluruh biaya tetap bulanan (sewa, gaji, utilitas, internet, lainnya) dikalikan 1,2. Seed simulasi sama dengan hasil utama.',
  'ramp-3': 'Penjualan butuh 3 bulan lebih lama untuk mencapai level normal. Penjualan saat normal tidak berubah, jadi Margin of Safety biasanya tetap.',
};
const CHIP = { good: 'Kas habis: rendah', warn: 'Kas habis: sedang', bad: 'Kas habis: tinggi' } as const;

/** US-11: stress presets (before → after) and the tornado. Mounted once in CashSimulation. */
export default function StressPanel({ view }: { view: StressView }) {
  const { horizon } = view;
  const flat = view.bars.every((bar) => bar.swing === 0);
  return <section className="fstress" aria-labelledby="stress-heading">
    <h2 id="stress-heading">Uji tekanan dan sensitivitas</h2>
    <p className="fsim-metrics-intro">Seberapa kuat rencanamu jika keadaan memburuk? Tiap kartu membandingkan hasil sekarang dengan hasil setelah satu tekanan, di atas pengaturan slider yang sedang kamu pakai. Semua angka adalah estimasi berdasarkan asumsi, bukan jaminan.</p>
    <div className="stat-card-grid">
      {view.scenarios.map((s) => <StatCard key={s.id} label={s.label} value={s.after.payback === null ? `Belum balik modal dalam ${horizon} bulan` : `Balik modal bulan ${s.after.payback}`} tone={s.tone} chip={CHIP[s.tone]}
        tooltip={TIPS[s.id] ?? 'Skenario tekanan dari mesin simulasi.'} interpretation={s.reading}
        rows={stressMetricRows(s, horizon)} note="Format: sekarang → setelah tekanan (perubahan dalam poin persentase). Nilai ROI, Profit Margin, dan Margin of Safety memakai skenario moderat (P50)." />)}
    </div>
    <section className="fstress-tornado-section" aria-labelledby="tornado-heading">
      <h3 id="tornado-heading">Asumsi mana yang paling berpengaruh?</h3>
      <p className="fsim-metrics-intro">Bulan balik modal jika tiap asumsi dibuat 20% lebih buruk atau lebih baik, satu per satu. Batang paling atas = paling berpengaruh. Setiap variasi menampilkan P50 Monte Carlo dengan seed yang sama.</p>
      {flat ? <p className="fsim-concern">Perubahan 20% pada satu asumsi tidak menggeser waktu balik modal, jadi tidak ada batang yang bisa diurutkan.</p>
        : <TornadoChart bars={view.bars} basePayback={view.basePayback} horizon={horizon} />}
    </section>
  </section>;
}
