import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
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
import ResultTabBar from './ResultTabBar';
import { costSource, fixedKeys, investmentKeys } from './costs';
import { salesSource } from './sales';
import { fundingSummary } from './funding';
import { ShortfallCard } from './ShortfallCard';
import './cash-simulation.css';
import './know-card.css';
import './result-page.css';
import { Select } from '../../components/Select';
import './result-type.css';

const TABS: { id: ResultTab; label: string }[] = [
  { id: 'ringkasan', label: 'Ringkasan' }, { id: 'arus-kas', label: 'Uang tiap bulan' }, { id: 'kelayakan', label: 'Layak atau tidak' },
  { id: 'uji-tekanan', label: 'Kalau keadaan memburuk' }, { id: 'asumsi', label: 'Asal angka' },
];
/** On wide screens the tabs and the plan actions move up onto the menu's row. */
function useTopSlots() {
  const [slots, setSlots] = useState<{ tabs: HTMLElement; tools: HTMLElement } | null>(null);
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 72rem)');
    const place = () => {
      const tabs = document.getElementById('result-tabs-slot');
      const tools = document.getElementById('result-tools-slot');
      setSlots(wide.matches && tabs && tools ? { tabs, tools } : null);
    };
    place();
    wide.addEventListener('change', place);
    return () => wide.removeEventListener('change', place);
  }, []);
  return slots;
}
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
  const slots = useTopSlots();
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
  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 5000);
    return () => window.clearTimeout(timer);
  }, [saved]);
  const summary = input && result && stress
    ? buildFinanceSummary({ category: plan.category, signal: plan.signal, sales: input.sales, salesChange, result, horizon, stress })
    : null;
  const narrative = useFinanceNarrative(summary, plan.businessType);
  const base = `/beranda/rencana/${plan.id}`;
  if (!input || !result) return <section className="fsim-page"><h1>Periksa isian terbaru dulu</h1><p>Lengkapi dan simpan pemeriksaan rencanamu sebelum melihat hasil. Hasil lama tidak ditampilkan kalau isianmu sudah berubah.</p><Link className="fh-primary" to={`${base}/tinjau`}>Periksa rencana<Arrow /></Link></section>;
  const selected = result.months[Math.min(month, horizon)]!;
  const funding = fundingSummary(input.funding, result.investment);
  const sourceRows = [
    { name: 'Rata-rata belanja per pembeli', value: money(input.sales.price), source: salesSource(input.sales, 'price') },
    { name: 'Pembeli per hari', value: `${input.sales.customersLow}–${input.sales.customersHigh}`, source: [...new Set([salesSource(input.sales, 'customersLow'), salesSource(input.sales, 'customersHigh')])].join(' / ') },
    { name: 'Hari buka per bulan', value: String(input.sales.days), source: salesSource(input.sales, 'days') },
    { name: 'Modal bahan atau barang per pembeli', value: money(input.costs.hpp), source: costSource(input.costs, 'hpp') },
    { name: 'Biaya sebelum buka', value: money(result.investment), source: 'Rincian biaya rencana' },
    { name: 'Biaya rutin per bulan', value: money(fixedKeys.reduce((total, key) => total + input.costs[key], 0)), source: 'Rincian biaya rencana' },
    { name: 'Modal', value: money(input.funding.ownCapital), source: 'Isian pengguna' },
    { name: 'Lama hitungan', value: `${horizon} bulan`, source: 'Pengaturan halaman ini' },
  ];
  const short = funding.remainder < 0;
  const investmentRows = { equipment: 'Peralatan', renovation: 'Renovasi dan persiapan', deposit: 'Uang jaminan sewa' };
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
    if (!onSave({ ...plan, status: 'simulated', cashSettings: { version: 1, modelVersion: FINANCE_MODEL_VERSION, months: horizon, salesChange, seed, snapshot } })) { setError('Hasil belum tersimpan. Izinkan penyimpanan browser lalu coba lagi.'); return; }
    setSaved(true); setError('');
  }
  const tabList = <div className="fsim-tabs" role="tablist" aria-label="Hasil perkiraan">{TABS.map((item) => <button key={item.id} type="button" role="tab" id={`result-tab-${item.id}`} aria-selected={tab === item.id} aria-controls={`result-panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1} className="fsim-tab" onClick={() => openTab(item.id)} onKeyDown={onTabKey}>{item.label}</button>)}</div>;
  const actions = <div className="fsim-header-actions">
        {!short && <div className="fsim-controls"><div className="ui-field is-inline"><span id="cash-horizon-label">Lama hitungan</span><Select labelledBy="cash-horizon-label" value={String(horizon)} options={CASH_HORIZONS.map((value) => ({ value: String(value), label: `${value} bulan` }))} onChange={(value) => { const next = Number(value) as CashHorizon; setHorizon(next); setMonth(next); changed(); }} /></div></div>}
        <Link className="fh-secondary rx-edit" to={`${base}/tinjau`} title="Ubah isian"><ToolIcon path="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /><span>Ubah isian</span></Link>
        {!short && <button className="fh-primary" type="button" onClick={exportPdf} disabled={!stress} title="Unduh laporan PDF"><ToolIcon path="M12 4v11M7 11l5 5 5-5M5 20h14" /><span><span>Unduh laporan </span>PDF</span></button>}
      </div>;
  return <section className={`fsim-page${slots ? ' has-top-tabs' : ''}`}>
    <div className="fsim-result-header">
      <div className="fh-heading"><h1>{plan.name}</h1><p>{salesChange !== 0 || priceChange !== 0 || fixedChange !== 0 ? 'Memakai angka uji coba dari tab Uang tiap bulan' : 'Perkiraan hasil usahamu'}</p></div>
      {!slots && actions}
    </div>
    {/* The wrapper keeps the result styles when the actions sit outside the report card. */}
    {slots && createPortal(<div className="fsim-page is-toolbar">{actions}</div>, slots.tools)}
    {short ? <div role="alert"><ShortfallCard total={funding.total} investment={result.investment}>
      <Link className="sf-action" to={`${base}/modal`}>Perbaiki modal</Link>
      <Link className="sf-action is-secondary" to={`${base}/biaya`}>Kurangi biaya</Link>
    </ShortfallCard></div> : result.issues.length > 0 ? <div className="fsim-concern" role="alert">
      <h2>Hasil belum bisa dihitung</h2><ul>{result.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
      <Link to={base + '/tinjau'}>Periksa isian tersimpan</Link>
    </div> : <>
    {!initialRunComplete && !stress && <div className="fsim-run-layer"><div className="fsim-run-status" role="status"><strong>Menyiapkan hasil</strong><progress aria-label="Menghitung hasil kalau keadaan memburuk" /><span>Menghitung kalau keadaan memburuk…</span></div></div>}
    {exportError && <p className="fsim-error" role="alert">{exportError}</p>}
    {slots ? createPortal(<ResultTabBar selected={tab}>{tabList}</ResultTabBar>, slots.tabs) : tabList}
    <div role="tabpanel" id="result-panel-ringkasan" aria-labelledby="result-tab-ringkasan" className="fsim-tabpanel" tabIndex={-1} hidden={tab !== 'ringkasan'}>
      <ResultCards result={result} horizon={horizon} onOpenMonthly={() => openTab('arus-kas', 'panel')} customers={((input.sales.customersLow + input.sales.customersHigh) / 2) * (1 + salesChange / 100)} />
      <div className="fsim-summary-detail">
        <div className="fsim-summary-advice"><NarrativePanel state={narrative} /></div>
      </div>
      {/* Ways onward are text links: they only repeat the tabs, so they must not compete with "Simpan hasil". */}
      <p className="rx-next">Baca juga:
        <button type="button" onClick={() => openTab('kelayakan', 'panel')}>Lihat penilaian lengkap</button>
        <button type="button" onClick={() => openTab('uji-tekanan', 'panel')}>Coba kalau keadaan memburuk</button>
      </p>
    </div>
    <div role="tabpanel" id="result-panel-arus-kas" aria-labelledby="result-tab-arus-kas" className="fsim-tabpanel" tabIndex={-1} hidden={tab !== 'arus-kas'}>
      <section className="fsim-whatif" aria-labelledby="whatif-heading"><h2 id="whatif-heading">Bagaimana jika…?</h2><p className="fsim-metrics-intro">Geser untuk mencoba. Isianmu tidak berubah.</p>
        <div className="fsim-sliders" role="group" aria-label="Coba ubah angka">
        <SliderRow label="Jumlah pembeli" value={salesChange} min={-50} max={50} step={5} onChange={(value) => { setSalesChange(value); changed(); }} />
        <SliderRow label="Harga jual" value={priceChange} min={PRICE_CHANGE_RANGE.min} max={PRICE_CHANGE_RANGE.max} step={PRICE_CHANGE_RANGE.step} onChange={setPriceChange} />
        <SliderRow label="Biaya rutin" value={fixedChange} min={FIXED_CHANGE_RANGE.min} max={FIXED_CHANGE_RANGE.max} step={FIXED_CHANGE_RANGE.step} onChange={setFixedChange} />
      </div>
      </section>
      <section className="fsim-chart-section" aria-labelledby="cash-chart-heading"><h2 id="cash-chart-heading">Uang tunaimu dari bulan ke bulan</h2><p>Bulan 0 adalah saat usaha baru buka.</p>
      <ul className="fsim-legend" aria-label="Keterangan grafik"><li><i className="is-p10" />Kalau kurang laku</li><li><i className="is-p50" />Biasanya</li><li><i className="is-p90" />Kalau laris</li></ul>
      <CashChart months={result.months} selected={month} onInspect={setMonth} height={230} />
    </section>
      {/* Reading one month sits in its own full-width row, so the chart and the three sliders fit on the first screen. */}
      <section className="fsim-chart-section fsim-month-section" aria-label="Angka per bulan">
      <label className="fsim-month-label" htmlFor="cash-month">Lihat bulan: {month === 0 ? '0 · uang awal' : month}<input id="cash-month" type="range" min="0" max={horizon} step="1" value={month} onChange={(event) => setMonth(Number(event.target.value))} /></label>
      <dl className="fsim-inspector" aria-live="polite" aria-atomic="true"><div><dt>Kalau kurang laku</dt><dd>{money(selected.p10)}</dd></div><div><dt>Biasanya</dt><dd>{money(selected.p50)}</dd></div><div><dt>Kalau laris</dt><dd>{money(selected.p90)}</dd></div></dl>
      <p className="fsim-percentiles">“Kalau kurang laku” dan “Kalau laris” bukan batas paling buruk atau paling baik.</p>
    </section>
      {result.startingCash === 0 && <p className="fsim-concern">Uang awal Rp0. Semua uang habis untuk biaya sebelum buka, jadi satu bulan rugi saja sudah membuat uang minus.</p>}
      <details className="fsim-table"><summary>Lihat angka setiap bulan</summary><div className="fsim-table-scroll" tabIndex={0} role="region" aria-label="Tabel uang tunai per bulan"><table><caption>Uangmu di akhir tiap bulan</caption><thead><tr><th scope="col">Bulan</th><th scope="col">Kalau kurang laku</th><th scope="col">Biasanya</th><th scope="col">Kalau laris</th></tr></thead><tbody>{result.months.map((item) => <tr key={item.month}><th scope="row">{item.month}</th><td>{money(item.p10)}</td><td>{money(item.p50)}</td><td>{money(item.p90)}</td></tr>)}</tbody></table></div></details>
    </div>
    <div role="tabpanel" id="result-panel-kelayakan" aria-labelledby="result-tab-kelayakan" className="fsim-tabpanel" tabIndex={-1} hidden={tab !== 'kelayakan'}>
      <MetricCards result={result} horizon={horizon} />
    </div>
    <div role="tabpanel" id="result-panel-uji-tekanan" aria-labelledby="result-tab-uji-tekanan" className="fsim-tabpanel" tabIndex={-1} hidden={tab !== 'uji-tekanan'}>
      {stress ? <StressPanel view={stress} /> : <p role="status">Menghitung kalau keadaan memburuk…</p>}
    </div>
    <div role="tabpanel" id="result-panel-asumsi" aria-labelledby="result-tab-asumsi" className="fsim-tabpanel" tabIndex={-1} hidden={tab !== 'asumsi'}>
      <div className="fsim-sources-grid">
        <section className="fsim-source-card"><h2>Angka yang dipakai</h2>
          <table><thead><tr><th scope="col">Isian</th><th scope="col">Angka</th><th scope="col">Asalnya</th></tr></thead>
            <tbody>{sourceRows.map((row) => <tr key={row.name}><th scope="row">{row.name}</th><td>{row.value}</td><td>{row.source}</td></tr>)}</tbody>
          </table>
        </section>
        <section className="fsim-source-card"><h2>Biaya sebelum buka</h2>
          <dl>{investmentKeys.map((key) => <div key={key}><dt>{investmentRows[key]}</dt><dd>{money(input.costs[key])}</dd></div>)}</dl>
          <h2>Modalmu</h2>
          <dl><div><dt>Modal</dt><dd>{money(input.funding.ownCapital)}</dd></div><div><dt>Pinjaman</dt><dd>{money(input.funding.usesLoan ? input.funding.principal : 0)}</dd></div><div><dt>Uang tunai saat mulai</dt><dd>{money(funding.remainder)}</dd></div></dl>
          <Link className="fsim-inline-action" to={`${base}/tinjau`}>Periksa isian tersimpan</Link>
        </section>
      </div>
      <section className="fs-know" aria-labelledby="result-know-title">
        <h2 id="result-know-title">Hal yang perlu kamu tahu</h2>
        <ul>
          <li>Ini perkiraan dari isianmu, bukan jaminan usaha berhasil atau saran meminjam.</li>
          <li>Pajak, musim sepi, hari tutup mendadak, dan kerusakan alat belum dihitung.</li>
          <li>Cek lagi angkamu langsung di lapangan.</li>
        </ul>
      </section>
      <details className="fsim-method"><summary>Cara hitung yang lebih rinci</summary><ul>
        <li>Lokavest menghitung {CASH_PATHS.toLocaleString('id-ID')} kemungkinan di browser (metode Monte Carlo) dengan mesin yang sama seperti paket perhitungan Lokavest. Isian yang sama selalu memberi hasil yang sama.</li>
        <li>Di tiap percobaan, jumlah pembeli diambil sekali di antara angka sepi dan ramai (angka di sekitar tengah lebih sering muncul). Harga biasanya bergeser sekitar 5%, dan jumlah pembeli tiap bulan sekitar 8%.</li>
        <li>Waktu sampai penjualan normal: {plan.sales?.rampMonths ? `penjualan mulai dari 40% lalu naik merata sampai normal dalam ${plan.sales.rampMonths} bulan, dari analisis lokasi` : 'tidak dipakai, karena jumlah pembeli tidak berasal dari analisis lokasi'}. Uji coba jumlah pembeli mengubah rentang tersebut; uji coba harga dan biaya rutin mengubah harga jual dan total biaya rutin (modal bahan per pembeli tetap).</li>
        <li>Uang awal = modal + pinjaman − peralatan − renovasi − uang jaminan sewa. Uang jaminan tidak dikembalikan selama lama hitungan ini.</li>
        <li>Uang diperiksa di akhir bulan, jadi kekurangan di tengah bulan belum dihitung.</li>
        <li>Tiap bulan: uang tunai ditambah uang masuk dikurangi modal bahan, lalu dikurangi biaya rutin dan cicilan. Cicilan dihitung sama besar tiap bulan dan berhenti setelah lama cicilan selesai; bunga 0% juga bisa. Semua pembeli dianggap membayar tunai dan bahan langsung dibayar.</li>
        <li>Balik modal adalah saat total untung usaha pertama kali menutup biaya sebelum buka; belum tentu tetap tertutup di bulan berikutnya. Risiko uang habis dan balik modal adalah dua ukuran yang berbeda.</li>
      </ul></details>
    </div>
    <div className="fsim-actions">{error && <p className="fsim-error" role="alert">{error}</p>}<Link className="fsim-home" to="/beranda"><Arrow back />Kembali ke Beranda</Link><button className="fh-primary" type="button" onClick={save}>Simpan hasil</button></div>
    {/* The live region stays mounted so screen readers announce the pop-up when its text appears. */}
    <div className="rx-toast-region" role="status">{saved && <div className="rx-toast">
      <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor" /><path d="M6.8 12.4l3.4 3.4 7-7.2" fill="none" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <p>Perubahan berhasil disimpan</p>
      <button type="button" aria-label="Tutup pemberitahuan" onClick={() => setSaved(false)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button>
    </div>}</div>
    </>}
  </section>;
}
function ToolIcon({ path }: { path: string }) { return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>; }
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
