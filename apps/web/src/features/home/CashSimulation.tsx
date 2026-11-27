import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Plan } from './plans';
import { isReviewCurrent, reviewSnapshot } from './review';
import { CASH_HORIZONS, CASH_PATHS, CASH_SEED, isCashSettings, simulateCash, type CashHorizon } from './cash-engine';
import CashChart from './CashChart';
import './cash-simulation.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: Math.abs(value) > 0 && Math.abs(value) < 1 ? 4 : 0 }).format(value);
const percent = (value: number) => new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 }).format(value);

export default function CashSimulation({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => boolean }) {
  const snapshot = reviewSnapshot(plan);
  const previous = isCashSettings(plan.cashSettings) && plan.cashSettings.snapshot === snapshot ? plan.cashSettings : null;
  const [horizon, setHorizon] = useState<CashHorizon>(previous?.months ?? 24);
  const [salesChange, setSalesChange] = useState(previous?.salesChange ?? 0);
  const [month, setMonth] = useState<number>(previous?.months ?? 24);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const ready = isReviewCurrent(plan);
  const seed = previous?.seed ?? CASH_SEED;
  const result = useMemo(() => ready && plan.sales && plan.costs && plan.funding ? simulateCash({ sales: plan.sales, costs: plan.costs, funding: plan.funding }, { months: horizon, salesChange, seed }) : null, [ready, plan.sales, plan.costs, plan.funding, horizon, salesChange, seed]);
  const base = `/beranda/rencana/${plan.id}`;
  if (!result) return <section className="fsim-page"><h1>Tinjau asumsi terbaru dulu</h1><p>Lengkapi dan simpan tinjauan yang sesuai dengan rencanamu sebelum menjalankan simulasi. Hasil lama tidak ditampilkan untuk asumsi yang sudah berubah.</p><Link className="fh-primary" to={`${base}/tinjau`}>Ke tinjauan asumsi<Arrow /></Link></section>;
  if (result.issues.length > 0) return <section className="fsim-page"><h1>Simulasi belum bisa dijalankan</h1><p>Perbaiki asumsi berikut agar hasilnya bermakna:</p><ul>{result.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul><Link className="fh-primary" to={`${base}/modal`}>Ubah modal dan pinjaman<Arrow /></Link><Link className="fh-secondary" to={`${base}/biaya`}>Ubah biaya usaha</Link></section>;
  const selected = result.months[Math.min(month, horizon)]!;
  function changed() { setSaved(false); setError(''); }
  function save() {
    if (!onSave({ ...plan, cashSettings: { version: 1, months: horizon, salesChange, seed, snapshot } })) { setError('Pengaturan simulasi belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Hasil di layar tetap bisa diperiksa.'); return; }
    setSaved(true); setError('');
  }
  return <section className="fsim-page">
    <Link className="fh-back" to={`${base}/tinjau`}><Arrow back />Kembali ke tinjauan</Link>
    <div className="fh-heading"><h1>Bagaimana kas usahamu bertahan?</h1><p>{plan.name} · proyeksi berdasarkan asumsi tersimpan, bukan jaminan hasil usaha.</p></div>
    {(plan.sales?.source === 'example' || plan.costs?.source === 'example') && <p className="fsim-example">Sebagian asumsi berawal dari contoh, termasuk jika sudah diubah. Hasil belum didukung pengukuran permintaan lokasi atau harga pasar.</p>}
    <div className="fsim-controls">
      <label htmlFor="cash-horizon">Lama simulasi<select id="cash-horizon" value={horizon} onChange={(event) => { const next = Number(event.target.value) as CashHorizon; setHorizon(next); setMonth(next); changed(); }}>{CASH_HORIZONS.map((value) => <option key={value} value={value}>{value} bulan</option>)}</select></label>
      <label htmlFor="cash-sales-change">Uji perubahan pelanggan: {salesChange > 0 ? '+' : ''}{salesChange}%<input id="cash-sales-change" type="range" min="-50" max="50" step="5" value={salesChange} onChange={(event) => { setSalesChange(Number(event.target.value)); changed(); }} /><span>−50% sampai +50%. Mengubah skenario ini tidak menimpa penjualan tersimpan.</span></label>
    </div>
    <section className="fsim-chart-section" aria-labelledby="cash-chart-heading"><h2 id="cash-chart-heading">Rentang saldo kas</h2><p>Dalam rupiah · B0 = setelah investasi awal, sebelum usaha berjalan.</p>
      <ul className="fsim-legend" aria-label="Keterangan grafik"><li><i className="is-p10" />P10 · batas bawah</li><li><i className="is-p50" />P50 · median</li><li><i className="is-p90" />P90 · batas atas</li></ul>
      <CashChart months={result.months} selected={month} />
      <p className="fsim-percentiles">P10 dan P90 adalah persentil 10 dan 90. Rentangnya mencakup sekitar 80% hasil tiap bulan, atau lebih jika ada nilai yang sama. P50 adalah median. Ini bukan batas terburuk–terbaik, dan garis median bukan satu jalur usaha.</p>
      <label className="fsim-month-label" htmlFor="cash-month">Lihat bulan: {month === 0 ? '0 · kas awal' : month}<input id="cash-month" type="range" min="0" max={horizon} step="1" value={month} onChange={(event) => setMonth(Number(event.target.value))} /></label>
      <dl className="fsim-inspector" aria-live="polite" aria-atomic="true"><div><dt>P10 · bulan {month}</dt><dd>{money(selected.p10)}</dd></div><div><dt>P50 · bulan {month}</dt><dd>{money(selected.p50)}</dd></div><div><dt>P90 · bulan {month}</dt><dd>{money(selected.p90)}</dd></div></dl>
    </section>
    <div className="fsim-metrics">
      <section><h2>Peluang kas habis</h2><p className="fsim-value">{percent(result.depletedProbability)}</p><p>Bagian dari {CASH_PATHS.toLocaleString('id-ID')} jalur yang saldo kasnya di bawah nol setidaknya sekali dari B1 sampai B{horizon}. Kas diperiksa pada akhir bulan; kekurangan di tengah bulan belum dihitung.</p>{result.startingCash === 0 && <p className="fsim-concern">Kas awal Rp0. Seluruh dana terpakai untuk investasi awal, jadi bulan pertama yang rugi langsung membuat kas negatif.</p>}</section>
      <section><h2>Titik impas operasional</h2><p className="fsim-value">{result.breakEvenCustomers === null ? 'Belum tercapai' : `${result.breakEvenCustomers.toLocaleString('id-ID')} pelanggan/hari`}</p><p>{result.breakEvenCustomers === null ? 'Harga jual tidak memberi margin yang cukup untuk menutup biaya tetap.' : `Pelanggan rata-rata harian minimum untuk menutup HPP, biaya tetap${result.installment > 0 ? ', dan cicilan' : ''} pada hari buka tersimpan, setelah masa ramp-up. Dibulatkan ke atas. Belum termasuk pajak.`}</p></section>
      <section><h2>Balik modal investasi</h2><p className="fsim-value">{result.medianPayback === null ? `Belum pada ≥50% jalur` : result.investment === 0 ? 'Investasi awal nol' : `Bulan ${result.medianPayback}`}</p><p>{percent(result.paybackProbability)} jalur menutup investasi awal dalam {horizon} bulan. Diukur dari akumulasi arus operasi sebelum pembiayaan dan pajak; dana modal atau pinjaman tidak dihitung sebagai pengembalian.</p>{result.investment > 0 && <p>Konservatif: {result.payback.conservative === null ? `belum dalam ${horizon} bulan` : `bulan ${result.payback.conservative}`} · Optimistis: {result.payback.optimistic === null ? `belum dalam ${horizon} bulan` : `bulan ${result.payback.optimistic}`}.</p>}</section>
    </div>
    <details className="fsim-table"><summary>Lihat angka setiap bulan</summary><div className="fsim-table-scroll" tabIndex={0} role="region" aria-label="Tabel saldo kas per bulan"><table><caption>Saldo kas dari {CASH_PATHS.toLocaleString('id-ID')} jalur simulasi</caption><thead><tr><th scope="col">Bulan</th><th scope="col">P10</th><th scope="col">P50</th><th scope="col">P90</th></tr></thead><tbody>{result.months.map((item) => <tr key={item.month}><th scope="row">{item.month}</th><td>{money(item.p10)}</td><td>{money(item.p50)}</td><td>{money(item.p90)}</td></tr>)}</tbody></table></div></details>
    <details className="fsim-method"><summary>Asumsi dan batas perhitungan</summary><ul><li>Monte Carlo di browser dengan mesin yang sama seperti di paket perhitungan Lokavest (<code>packages/scoring</code>): {CASH_PATHS.toLocaleString('id-ID')} jalur dengan benih tetap, jadi input yang sama selalu memberi hasil yang sama.</li><li>Tiap jalur menarik satu tingkat pelanggan dari distribusi segitiga pada rentang sepi–ramai (nilai tengah paling sering muncul), satu faktor harga (normal, simpangan 5%), lalu derau bulanan 8%. Tingkat penjualan ditarik sekali per jalur agar ketidakpastian tidak hilang karena dirata-rata antarbulan.</li><li>Ramp-up: {plan.sales?.rampMonths ? `penjualan mulai dari 40% lalu naik merata sampai normal dalam ${plan.sales.rampMonths} bulan, dari analisis lokasi` : 'tidak ada, karena rentang pelanggan tidak berasal dari analisis lokasi'}. Uji perubahan pelanggan mengalikan rentang tersebut.</li><li>Kas awal = modal sendiri + pinjaman − peralatan − renovasi − deposit. Deposit tidak dikembalikan selama horizon ini.</li><li>Setiap bulan: kas ditambah omzet × (1 − HPP ÷ harga), lalu dikurangi biaya tetap dan cicilan. Cicilan anuitas berhenti sesuai tenor; bunga 0% didukung. Semua transaksi diasumsikan langsung tunai dan HPP langsung dibayar.</li><li>Belum ada tren, musim, risiko hari tutup, pajak, penyusutan, tambahan modal, atau penjualan aset. Jalur diteruskan meski kas negatif untuk memperlihatkan kebutuhan dana, bukan berarti usaha bisa beroperasi tanpa dana.</li><li>Balik modal adalah saat akumulasi arus operasi pertama kali menutup investasi awal, bukan jaminan akan tetap tertutup pada bulan berikutnya. Peluang kas habis dan balik modal berbeda ukuran.</li><li>Hasil belum menjadi rekomendasi modal aman, penilaian kredit, atau pengganti pemeriksaan asumsi usaha.</li></ul></details>
    <div className="fsim-actions">{error && <p className="fsim-error" role="alert">{error}</p>}{saved && <p role="status">Pengaturan simulasi tersimpan di draft perangkat ini.</p>}<button className="fh-primary" type="button" onClick={save}>Simpan pengaturan simulasi<Arrow /></button><Link className="fh-secondary" to={`${base}/tinjau`}>Ubah asumsi rencana</Link><Link className="fsim-home" to="/beranda">Kembali ke Beranda</Link><p className="fh-caption">Yang disimpan adalah horizon dan skenario. Hasil dihitung ulang secara konsisten saat dibuka. Draft tetap dapat diedit.</p></div>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
