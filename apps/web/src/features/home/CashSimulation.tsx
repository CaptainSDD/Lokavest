import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Plan } from './plans';
import { isReviewCurrent, matchesReviewSnapshot, reviewSnapshot } from './review';
import { CASH_HORIZONS, CASH_PATHS, CASH_SEED, FIXED_CHANGE_RANGE, PRICE_CHANGE_RANGE, isCashSettings, simulateCash, type CashHorizon } from './cash-engine';
import { SliderRow } from '../../components/SliderRow';
import CashChart from './CashChart';
import MetricCards from './MetricCards';
import StressPanel from './StressPanel';
import NarrativePanel, { useFinanceNarrative } from './NarrativePanel';
import { FINANCE_MODEL_VERSION } from '@framing/scoring';
import { buildFinanceSummary } from './narrative-summary';
import { useStressView } from './useStressView';
import { buildFinanceReportData, writeFinanceReport } from './finance-report';
import ResultCards, { type ResultTab } from './ResultCards';
import { costSource, fixedKeys, investmentKeys } from './costs';
import { salesSource } from './sales';
import { fundingSummary } from './funding';
import './cash-simulation.css';

const TABS: { id: ResultTab; label: string }[] = [
  { id: 'ringkasan', label: 'Ringkasan' }, { id: 'arus-kas', label: 'Arus kas' }, { id: 'kelayakan', label: 'Kelayakan' },
  { id: 'uji-tekanan', label: 'Uji tekanan' }, { id: 'asumsi', label: 'Asumsi & sumber' },
];
const isTab = (value: string | null): value is ResultTab => TABS.some((tab) => tab.id === value);

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: Math.abs(value) > 0 && Math.abs(value) < 1 ? 4 : 0 }).format(value);

export default function CashSimulation({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => boolean }) {
  const snapshot = reviewSnapshot(plan);
  const previous = isCashSettings(plan.cashSettings) && matchesReviewSnapshot(plan.cashSettings.snapshot, snapshot) ? plan.cashSettings : null;
  const [horizon, setHorizon] = useState<CashHorizon>(previous?.months ?? 24);
  const [salesChange, setSalesChange] = useState(previous?.salesChange ?? 0);
  const [priceChange, setPriceChange] = useState(0);
  const [fixedChange, setFixedChange] = useState(0);
  const [month, setMonth] = useState<number>(previous?.months ?? 24);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [exportError, setExportError] = useState('');
  const [initialRunComplete, setInitialRunComplete] = useState(false);
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab: ResultTab = isTab(requested) ? requested : 'ringkasan';
  /** `focus`: 'tab' after arrow keys, 'panel' when a Ringkasan card sends the reader to the detail. */
  function openTab(next: ResultTab, focus: 'none' | 'tab' | 'panel' = 'none') {
    setParams((current) => { const copy = new URLSearchParams(current); if (next === 'ringkasan') copy.delete('tab'); else copy.set('tab', next); return copy; }, { replace: true });
    if (focus !== 'none') requestAnimationFrame(() => document.getElementById(`result-${focus}-${next}`)?.focus());
  }
  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    const index = TABS.findIndex((item) => item.id === tab);
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key as 'ArrowRight' | 'ArrowLeft'];
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1 : move === undefined ? null : (index + move + TABS.length) % TABS.length;
    if (target === null) return;
    event.preventDefault();
    openTab(TABS[target]!.id, 'tab');
  }
  const ready = isReviewCurrent(plan);
  const seed = previous?.seed ?? CASH_SEED;
  const input = useMemo(() => plan.sales && plan.costs && plan.funding
    ? { sales: plan.sales, costs: plan.costs, funding: plan.funding } : null, [plan.sales, plan.costs, plan.funding]);
  const settings = useMemo(() => ({ months: horizon, salesChange, seed, priceChange, fixedChange }), [horizon, salesChange, seed, priceChange, fixedChange]);
  const result = useMemo(() => ready && input ? simulateCash(input, settings) : null, [ready, input, settings]);
  const stressWork = useMemo((): Parameters<typeof import('./stress-view').buildStress> | null =>
    input && result && result.issues.length === 0 ? [input, settings, result.finance] : null, [input, result, settings]);
  const stress = useStressView(stressWork);
  useEffect(() => { if (stress) setInitialRunComplete(true); }, [stress]);
  const summary = input && result && stress
    ? buildFinanceSummary({ category: plan.category, signal: plan.signal, sales: input.sales, salesChange, result, horizon, stress })
    : null;
  const narrative = useFinanceNarrative(summary, plan.businessType);
  const base = `/beranda/rencana/${plan.id}`;
  if (!input || !result) return <section className="fsim-page"><h1>Tinjau asumsi terbaru dulu</h1><p>Lengkapi dan simpan tinjauan yang sesuai dengan rencanamu sebelum menjalankan simulasi. Hasil lama tidak ditampilkan untuk asumsi yang sudah berubah.</p><Link className="fh-primary" to={`${base}/tinjau`}>Ke tinjauan asumsi<Arrow /></Link></section>;
  const selected = result.months[Math.min(month, horizon)]!;
  const funding = fundingSummary(input.funding, result.investment);
  const sourceRows = [
    { name: 'Harga per transaksi', value: money(input.sales.price), source: salesSource(input.sales, 'price') },
    { name: 'Pelanggan per hari', value: `${input.sales.customersLow}–${input.sales.customersHigh}`, source: `${salesSource(input.sales, 'customersLow')} / ${salesSource(input.sales, 'customersHigh')}` },
    { name: 'Hari buka per bulan', value: String(input.sales.days), source: salesSource(input.sales, 'days') },
    { name: 'HPP per transaksi', value: money(input.costs.hpp), source: costSource(input.costs, 'hpp') },
    { name: 'Investasi awal', value: money(result.investment), source: 'Rincian biaya rencana' },
    { name: 'Biaya tetap per bulan', value: money(fixedKeys.reduce((total, key) => total + input.costs[key], 0)), source: 'Rincian biaya rencana' },
    { name: 'Modal sendiri', value: money(input.funding.ownCapital), source: 'Isian pengguna' },
    { name: 'Horizon simulasi', value: `${horizon} bulan`, source: 'Pengaturan simulasi' },
  ];
  const investmentRows = { equipment: 'Peralatan', renovation: 'Renovasi dan persiapan', deposit: 'Deposit sewa' };
  function changed() { setSaved(false); setError(''); }
  function exportPdf() {
    // Built synchronously, so the window opens inside the click and is not blocked.
    const target = window.open('', '_blank');
    if (target === null) { setExportError('Browser memblokir jendela laporan. Izinkan pop-up untuk situs ini lalu coba lagi.'); return; }
    target.opener = null;
    try {
      writeFinanceReport(target, buildFinanceReportData({ plan, input: input!, settings, result: result!, stress: stress!, shown: narrative.narrative }));
      setExportError('');
    } catch { target.close(); setExportError('Laporan gagal disiapkan. Coba lagi.'); }
  }
  function save() {
    if (!onSave({ ...plan, status: 'simulated', cashSettings: { version: 1, modelVersion: FINANCE_MODEL_VERSION, months: horizon, salesChange, seed, snapshot } })) { setError('Pengaturan simulasi belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Hasil di layar tetap bisa diperiksa.'); return; }
    setSaved(true); setError('');
  }
  return <section className="fsim-page">
    <header className="fsim-result-header">
      <div className="fh-heading"><h1>{plan.name}</h1><p>Hasil simulasi finansial</p></div>
      <div className="fsim-header-actions">
        <div className="fsim-controls"><label htmlFor="cash-horizon">Lama simulasi<select id="cash-horizon" value={horizon} onChange={(event) => { const next = Number(event.target.value) as CashHorizon; setHorizon(next); setMonth(next); changed(); }}>{CASH_HORIZONS.map((value) => <option key={value} value={value}>{value} bulan</option>)}</select></label></div>
        <Link className="fh-secondary" to={`${base}/tinjau`}>Ubah asumsi</Link>
        <button className="fh-primary" type="button" onClick={exportPdf} disabled={!stress}>Unduh laporan PDF</button>
      </div>
    </header>
    <div className="fsim-result-notices">
      {!plan.signal && <p>Tanpa data lokasi. Perkiraan pelanggan mengikuti asumsi rencana.</p>}
      {plan.signal && plan.signal.confidence < 60 && <p>Data lokasi terbatas. Periksa perkiraan pelanggan melalui survei langsung.</p>}
      {(plan.sales?.source === 'example' || plan.costs?.source === 'example') && <p>Sebagian asumsi berawal dari contoh. Periksa tab Asumsi &amp; sumber.</p>}
    </div>
    {result.issues.length > 0 ? <div className="fsim-concern" role="alert">
      <h2>Simulasi belum bisa dijalankan</h2><ul>{result.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
      <Link to={base + '/tinjau'}>Periksa asumsi tersimpan</Link>
    </div> : <>
    {!initialRunComplete && !stress && <div className="fsim-run-layer"><div className="fsim-run-status" role="status"><strong>Menyiapkan hasil simulasi</strong><progress aria-label="Menghitung uji tekanan dan sensitivitas" /><span>Menghitung uji tekanan dan sensitivitas…</span></div></div>}
    {exportError && <p className="fsim-error" role="alert">{exportError}</p>}
    {(salesChange !== 0 || priceChange !== 0 || fixedChange !== 0) && <p className="fsim-scenario-note">Hasil di semua tab memakai uji “Bagaimana jika…?” yang sedang aktif. Atur ulang slider di tab Arus kas untuk kembali ke asumsi tersimpan.</p>}
    <div className="fsim-tabs" role="tablist" aria-label="Hasil simulasi">{TABS.map((item) => <button key={item.id} type="button" role="tab" id={`result-tab-${item.id}`} aria-selected={tab === item.id} aria-controls={`result-panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1} className="fsim-tab" onClick={() => openTab(item.id)} onKeyDown={onTabKey}>{item.label}</button>)}</div>
    <div role="tabpanel" id="result-panel-ringkasan" aria-labelledby="result-tab-ringkasan" className="fsim-tabpanel" tabIndex={-1} hidden={tab !== 'ringkasan'}>
      <ResultCards result={result} horizon={horizon} onOpen={() => openTab('kelayakan', 'panel')} />
      <div className="fsim-summary-detail">
        <section className="fsim-chart-section" aria-label="Proyeksi saldo kas">
          <h2>Proyeksi saldo kas</h2>
          <ul className="fsim-legend" aria-label="Keterangan grafik"><li><i className="is-p10" />Konservatif (P10)</li><li><i className="is-p50" />Moderat (P50)</li><li><i className="is-p90" />Optimistis (P90)</li></ul>
          <CashChart months={result.months} selected={month} onInspect={setMonth} />
          <button className="fsim-inline-action" type="button" onClick={() => openTab('arus-kas', 'panel')}>Buka proyeksi kas</button>
        </section>
        <div className="fsim-summary-advice"><NarrativePanel state={narrative} /><button className="fsim-inline-action" type="button" onClick={() => openTab('uji-tekanan', 'panel')}>Uji tekanan</button></div>
      </div>
    </div>
    <div role="tabpanel" id="result-panel-arus-kas" aria-labelledby="result-tab-arus-kas" className="fsim-tabpanel" tabIndex={-1} hidden={tab !== 'arus-kas'}>
      <section className="fsim-whatif" aria-labelledby="whatif-heading"><h2 id="whatif-heading">Bagaimana jika…?</h2><p className="fsim-metrics-intro">Geser untuk melihat dampaknya. Rencana asli tidak berubah sampai kamu menyimpan pengaturan simulasi.</p>
        <div className="fsim-sliders" role="group" aria-label="Uji skenario">
        <SliderRow label="Perubahan pelanggan" value={salesChange} min={-50} max={50} step={5} onChange={(value) => { setSalesChange(value); changed(); }} hint="Mengubah rentang pelanggan per hari. Tidak menimpa penjualan tersimpan." />
        <SliderRow label="Perubahan harga jual" value={priceChange} min={PRICE_CHANGE_RANGE.min} max={PRICE_CHANGE_RANGE.max} step={PRICE_CHANGE_RANGE.step} onChange={setPriceChange} hint="HPP per transaksi tetap, jadi harga lebih tinggi menambah margin. Hanya uji coba, tidak disimpan." />
        <SliderRow label="Perubahan biaya tetap" value={fixedChange} min={FIXED_CHANGE_RANGE.min} max={FIXED_CHANGE_RANGE.max} step={FIXED_CHANGE_RANGE.step} onChange={setFixedChange} hint="Sewa, gaji, utilitas, internet, dan lainnya. Hanya uji coba, tidak disimpan." />
      </div>
      </section>
      <section className="fsim-chart-section" aria-labelledby="cash-chart-heading"><h2 id="cash-chart-heading">Rentang saldo kas</h2><p>Dalam rupiah · B0 = setelah investasi awal, sebelum usaha berjalan.</p>
      <ul className="fsim-legend" aria-label="Keterangan grafik"><li><i className="is-p10" />Konservatif (P10) · batas bawah</li><li><i className="is-p50" />Moderat (P50) · median</li><li><i className="is-p90" />Optimistis (P90) · batas atas</li></ul>
      <CashChart months={result.months} selected={month} onInspect={setMonth} />
      <p className="fsim-percentiles">P10 dan P90 adalah persentil 10 dan 90. Rentangnya mencakup sekitar 80% hasil tiap bulan, atau lebih jika ada nilai yang sama. P50 adalah median. Ini bukan batas terburuk–terbaik, dan garis median bukan satu jalur usaha.</p>
      <label className="fsim-month-label" htmlFor="cash-month">Lihat bulan: {month === 0 ? '0 · kas awal' : month}<input id="cash-month" type="range" min="0" max={horizon} step="1" value={month} onChange={(event) => setMonth(Number(event.target.value))} /></label>
      <dl className="fsim-inspector" aria-live="polite" aria-atomic="true"><div><dt>Konservatif (P10) · bulan {month}</dt><dd>{money(selected.p10)}</dd></div><div><dt>Moderat (P50) · bulan {month}</dt><dd>{money(selected.p50)}</dd></div><div><dt>Optimistis (P90) · bulan {month}</dt><dd>{money(selected.p90)}</dd></div></dl>
    </section>
      {result.startingCash === 0 && <p className="fsim-concern">Kas awal Rp0. Seluruh dana terpakai untuk investasi awal, jadi bulan pertama yang rugi langsung membuat kas negatif.</p>}
      <details className="fsim-table"><summary>Lihat angka setiap bulan</summary><div className="fsim-table-scroll" tabIndex={0} role="region" aria-label="Tabel saldo kas per bulan"><table><caption>Saldo kas dari {CASH_PATHS.toLocaleString('id-ID')} jalur simulasi</caption><thead><tr><th scope="col">Bulan</th><th scope="col">Konservatif (P10)</th><th scope="col">Moderat (P50)</th><th scope="col">Optimistis (P90)</th></tr></thead><tbody>{result.months.map((item) => <tr key={item.month}><th scope="row">{item.month}</th><td>{money(item.p10)}</td><td>{money(item.p50)}</td><td>{money(item.p90)}</td></tr>)}</tbody></table></div></details>
    </div>
    <div role="tabpanel" id="result-panel-kelayakan" aria-labelledby="result-tab-kelayakan" className="fsim-tabpanel" tabIndex={-1} hidden={tab !== 'kelayakan'}>
      <MetricCards result={result} horizon={horizon} />
    <p className="fsim-metrics-intro">Kas diperiksa pada akhir bulan; kekurangan di tengah bulan belum dihitung. Balik modal diukur dari akumulasi arus operasi, bukan dari dana modal atau pinjaman.</p>
    </div>
    <div role="tabpanel" id="result-panel-uji-tekanan" aria-labelledby="result-tab-uji-tekanan" className="fsim-tabpanel" tabIndex={-1} hidden={tab !== 'uji-tekanan'}>
      {stress ? <StressPanel view={stress} /> : <p role="status">Menghitung uji tekanan dan sensitivitas…</p>}
    </div>
    <div role="tabpanel" id="result-panel-asumsi" aria-labelledby="result-tab-asumsi" className="fsim-tabpanel" tabIndex={-1} hidden={tab !== 'asumsi'}>
      <div className="fsim-sources-grid">
        <section className="fsim-source-card"><h2>Sumber asumsi</h2>
          <table><thead><tr><th scope="col">Asumsi</th><th scope="col">Nilai tersimpan</th><th scope="col">Sumber</th></tr></thead>
            <tbody>{sourceRows.map((row) => <tr key={row.name}><th scope="row">{row.name}</th><td>{row.value}</td><td>{row.source}</td></tr>)}</tbody>
          </table>
        </section>
        <section className="fsim-source-card"><h2>Komponen investasi awal</h2>
          <dl>{investmentKeys.map((key) => <div key={key}><dt>{investmentRows[key]}</dt><dd>{money(input.costs[key])}</dd></div>)}</dl>
          <h2>Struktur modal</h2>
          <dl><div><dt>Modal sendiri</dt><dd>{money(input.funding.ownCapital)}</dd></div><div><dt>Pinjaman</dt><dd>{money(input.funding.usesLoan ? input.funding.principal : 0)}</dd></div><div><dt>Kas awal</dt><dd>{money(funding.remainder)}</dd></div></dl>
          <Link className="fsim-inline-action" to={`${base}/tinjau`}>Periksa asumsi tersimpan</Link>
        </section>
      </div>
      <details className="fsim-method" open><summary>Asumsi dan batas perhitungan</summary><ul><li>Monte Carlo di browser dengan mesin yang sama seperti di paket perhitungan Lokavest (<code>packages/scoring</code>): {CASH_PATHS.toLocaleString('id-ID')} jalur dengan benih tetap, jadi input yang sama selalu memberi hasil yang sama.</li><li>Tiap jalur menarik satu tingkat pelanggan dari distribusi segitiga pada rentang sepi–ramai (nilai tengah paling sering muncul), satu faktor harga (normal, simpangan 5%), lalu derau bulanan 8%. Tingkat penjualan ditarik sekali per jalur agar ketidakpastian tidak hilang karena dirata-rata antarbulan.</li><li>Ramp-up: {plan.sales?.rampMonths ? `penjualan mulai dari 40% lalu naik merata sampai normal dalam ${plan.sales.rampMonths} bulan, dari analisis lokasi` : 'tidak ada, karena rentang pelanggan tidak berasal dari analisis lokasi'}. Uji perubahan pelanggan mengalikan rentang tersebut; uji harga dan biaya tetap mengubah harga jual dan total biaya tetap (HPP per transaksi tetap).</li><li>Kas awal = modal sendiri + pinjaman − peralatan − renovasi − deposit. Deposit tidak dikembalikan selama horizon ini.</li><li>Setiap bulan: kas ditambah omzet × (1 − HPP ÷ harga), lalu dikurangi biaya tetap dan cicilan. Cicilan anuitas berhenti sesuai tenor; bunga 0% didukung. Semua transaksi diasumsikan langsung tunai dan HPP langsung dibayar.</li><li>Belum ada tren, musim, risiko hari tutup, pajak, penyusutan, tambahan modal, atau penjualan aset. Jalur diteruskan meski kas negatif untuk memperlihatkan kebutuhan dana, bukan berarti usaha bisa beroperasi tanpa dana.</li><li>Balik modal adalah saat akumulasi arus operasi pertama kali menutup investasi awal, bukan jaminan akan tetap tertutup pada bulan berikutnya. Peluang kas habis dan balik modal berbeda ukuran.</li><li>Hasil belum menjadi rekomendasi modal aman, penilaian kredit, atau pengganti pemeriksaan asumsi usaha.</li></ul></details>
    </div>
    <div className="fsim-actions">{error && <p className="fsim-error" role="alert">{error}</p>}{saved && <p role="status">Simulasi tersimpan. Rencana ini sekarang berstatus “Sudah disimulasikan”.</p>}<button className="fh-primary" type="button" onClick={save}>Simpan pengaturan simulasi<Arrow /></button><Link className="fsim-home" to="/beranda">Kembali ke Beranda</Link><p className="fh-caption">Proyeksi ini berdasarkan asumsi rencana. Di jendela cetak, pilih “Simpan sebagai PDF” untuk mengunduh laporan.</p></div>
    </>}
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
