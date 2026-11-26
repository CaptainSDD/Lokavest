import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CATEGORY_TEMPLATES, monthlyInstallment, totalInterest } from '@framing/scoring';
import { CATEGORY_OPTIONS, buildFinanceInput, categoryLabel, defaultCapital, defaultCosts, rupiah, seedFor, sumItems } from './finance-plan';
import type { CapitalAssumptions, CostAssumptions, Plan, PlanCostItem } from './plans';
import './finance-steps.css';

const base = '/beranda/rencana';
type StepName = 'biaya' | 'modal' | 'tinjau';
type Props = { plan: Plan; step: StepName; onSave: (plan: Plan) => boolean };

const TITLES: Record<StepName, { n: number; label: string }> = {
  biaya: { n: 4, label: 'Biaya operasional' },
  modal: { n: 5, label: 'Modal dan pinjaman' },
  tinjau: { n: 6, label: 'Tinjau asumsi' },
};

export default function FinanceSteps({ plan, step, onSave }: Props) {
  const { n, label } = TITLES[step];
  const prev = step === 'biaya' ? 'penjualan' : step === 'modal' ? 'biaya' : 'modal';
  if (!plan.locationConfirmed || !plan.sales) {
    return <section><h1>Lengkapi langkah sebelumnya</h1><p>Konfirmasi lokasi dan perkiraan penjualan dulu sebelum menyusun biaya dan modal.</p><Link className="fh-primary" to={`${base}/${plan.id}`}>Lanjutkan rencana</Link></section>;
  }
  if (!plan.businessType) return <TypePicker plan={plan} onSave={onSave} />;
  return <section className="ff-step">
    <Link className="fh-back" to={`${base}/${plan.id}/${prev}`}>Kembali</Link>
    <p className="fh-step-label">Langkah {n} dari 6 · {label}</p>
    <progress value={n} max={6} aria-label={`Langkah ${n} dari 6`} />
    {step === 'biaya' && <CostsStep plan={plan} onSave={onSave} />}
    {step === 'modal' && <CapitalStep plan={plan} onSave={onSave} />}
    {step === 'tinjau' && <ReviewStep plan={plan} onSave={onSave} />}
  </section>;
}

function TypePicker({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => boolean }) {
  const [value, setValue] = useState('');
  return <section className="ff-step"><h1>Pilih jenis usaha</h1><p>Rencana ini dibuat sebelum daftar 7 jenis usaha ditetapkan. Pilih satu agar template biaya bisa dipakai.</p>
    <div className="fh-form"><label>Jenis usaha<select value={value} onChange={(e) => setValue(e.target.value)}><option value="" disabled>Pilih jenis usaha</option>{CATEGORY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
      <button className="fh-primary" type="button" disabled={!value} onClick={() => { const type = CATEGORY_OPTIONS.find((o) => o.value === value)?.value; if (type) onSave({ ...plan, businessType: type, category: categoryLabel(type) }); }}>Simpan jenis usaha</button></div></section>;
}

const SOURCE_LABEL = { contoh: 'contoh', literatur: 'literatur', manual: 'diubah' } as const;
function SourceBadge({ item }: { item: PlanCostItem }) {
  return <span className={`ff-badge is-${item.source}`}>{SOURCE_LABEL[item.source]}{item.source === 'literatur' && item.reference ? ` · ${item.reference}` : ''}</span>;
}

function CostRow({ item, onChange }: { item: PlanCostItem; onChange: (next: PlanCostItem) => void }) {
  const changed = item.amount !== item.defaultAmount;
  return <div className="ff-row">
    <label htmlFor={`cost-${item.id}`}>{item.label}</label>
    <input id={`cost-${item.id}`} type="number" inputMode="numeric" min="0" max="1000000000000" step="1000" value={Number.isFinite(item.amount) ? item.amount : ''} onChange={(e) => { const amount = e.target.value === '' ? 0 : Number(e.target.value); onChange({ ...item, amount, source: amount === item.defaultAmount ? 'contoh' : 'manual' }); }} />
    <SourceBadge item={item} />
    {changed && <button type="button" className="ff-reset" onClick={() => onChange({ ...item, amount: item.defaultAmount, source: 'contoh' })}>Kembalikan {rupiah(item.defaultAmount)}</button>}
  </div>;
}

function CostsStep({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => boolean }) {
  const type = plan.businessType!;
  const [costs, setCosts] = useState<CostAssumptions>(() => plan.costs ?? defaultCosts(type));
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const errorRef = useRef<HTMLParagraphElement>(null);
  const set = (key: 'investment' | 'fixed') => (item: PlanCostItem) => setCosts((c) => ({ ...c, [key]: c[key].map((i) => (i.id === item.id ? item : i)) }));
  const cogsChanged = Math.abs(costs.cogsRate - costs.defaultCogsRate) > 1e-9;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = (event.nativeEvent as SubmitEvent).submitter instanceof HTMLButtonElement && ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement).value === 'next';
    if (sumItems(costs.investment) <= 0) { setError('Investasi awal tidak boleh nol. Isi minimal satu biaya awal.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    if (!onSave({ ...plan, costs, step: Math.max(plan.step, next ? 5 : 4) })) { setError('Biaya belum tersimpan. Izinkan penyimpanan browser lalu coba lagi.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    setError('');
    if (next) navigate(`${base}/${plan.id}/modal`, { state: { notice: 'Biaya tersimpan. Sekarang atur modal dan pinjaman.' } });
  }
  return <form onSubmit={submit} className="ff-form">
    <div className="fh-heading"><h1>Berapa biaya usahamu?</h1><p>Angka awal adalah <strong>contoh</strong> untuk {CATEGORY_TEMPLATES[type].label.toLowerCase()} di kota sebesar Semarang, bukan data pasti. Ubah sesuai penawaran nyata yang kamu dapat.</p></div>
    <fieldset className="ff-group"><legend>Investasi awal (sekali bayar)</legend>{costs.investment.map((i) => <CostRow key={i.id} item={i} onChange={set('investment')} />)}<p className="ff-total">Total investasi awal <strong>{rupiah(sumItems(costs.investment))}</strong></p></fieldset>
    <fieldset className="ff-group"><legend>Biaya tetap per bulan</legend>{costs.fixed.map((i) => <CostRow key={i.id} item={i} onChange={set('fixed')} />)}<p className="ff-total">Total biaya tetap <strong>{rupiah(sumItems(costs.fixed))}/bulan</strong></p></fieldset>
    <fieldset className="ff-group"><legend>Harga pokok penjualan (HPP)</legend>
      <div className="ff-row"><label htmlFor="cogs">HPP, persen dari omzet</label><input id="cogs" type="number" inputMode="decimal" min="0" max="95" step="1" value={Math.round(costs.cogsRate * 1000) / 10} onChange={(e) => { const rate = Math.min(0.95, Math.max(0, Number(e.target.value) / 100)); setCosts((c) => ({ ...c, cogsRate: rate })); }} /><span className={`ff-badge ${cogsChanged ? 'is-manual' : 'is-contoh'}`}>{cogsChanged ? 'diubah' : 'contoh'}</span>{cogsChanged && <button type="button" className="ff-reset" onClick={() => setCosts((c) => ({ ...c, cogsRate: c.defaultCogsRate }))}>Kembalikan {Math.round(costs.defaultCogsRate * 100)}%</button>}</div>
      <p className="fh-caption">Biaya bahan atau barang untuk setiap Rp100 omzet. Sisanya adalah margin kotor.</p></fieldset>
    {error && <p className="fs-error" role="alert" tabIndex={-1} ref={errorRef}>{error}</p>}
    <div className="fs-actions"><button className="fh-primary" type="submit" value="next">Simpan & lanjut ke modal</button><button className="fh-secondary" type="submit" value="save">Simpan draft dulu</button></div>
  </form>;
}

function CapitalStep({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => boolean }) {
  const costs = plan.costs;
  const [cap, setCap] = useState<CapitalAssumptions>(() => plan.capital ?? (costs ? defaultCapital(costs) : { equity: 0, loan: 0, ratePct: 12, tenorMonths: 0, horizonMonths: 18 }));
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const errorRef = useRef<HTMLParagraphElement>(null);
  if (!costs) return <div><h1>Isi biaya dulu</h1><p>Modal dibandingkan dengan investasi awal, jadi biaya harus diisi lebih dulu.</p><Link className="fh-primary" to={`${base}/${plan.id}/biaya`}>Ke langkah biaya</Link></div>;
  const need = sumItems(costs.investment);
  const gap = need - (cap.equity + cap.loan);
  const installment = monthlyInstallment(cap.loan, cap.ratePct, cap.tenorMonths);
  const interest = totalInterest(cap.loan, cap.ratePct, cap.tenorMonths);
  const num = (key: 'equity' | 'loan' | 'ratePct' | 'tenorMonths') => (e: { target: { value: string } }) => setCap((c) => ({ ...c, [key]: e.target.value === '' ? 0 : Number(e.target.value) }));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === 'next';
    const problem = gap > 0 ? `Modal kurang ${rupiah(gap)} untuk menutup investasi awal ${rupiah(need)}. Tambah modal sendiri atau pinjaman.` : cap.loan > 0 && cap.tenorMonths < 1 ? 'Isi tenor pinjaman minimal 1 bulan.' : cap.ratePct < 0 || cap.ratePct > 100 ? 'Bunga harus antara 0% dan 100% per tahun.' : '';
    if (problem) { setError(problem); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    const saved: CapitalAssumptions = { ...cap, tenorMonths: cap.loan > 0 ? cap.tenorMonths : 0 };
    if (!onSave({ ...plan, capital: saved, step: Math.max(plan.step, next ? 6 : 5) })) { setError('Modal belum tersimpan. Izinkan penyimpanan browser lalu coba lagi.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    setError('');
    if (next) navigate(`${base}/${plan.id}/tinjau`, { state: { notice: 'Modal tersimpan. Tinjau semua asumsi sebelum simulasi.' } });
  }
  return <form onSubmit={submit} className="ff-form">
    <div className="fh-heading"><h1>Dari mana modalnya?</h1><p>Investasi awalmu {rupiah(need)}. Modal sendiri dan pinjaman harus menutupnya; kelebihannya menjadi kas awal untuk bertahan.</p></div>
    <div className="fh-form">
      <label htmlFor="equity">Modal sendiri (Rp)<input id="equity" type="number" inputMode="numeric" min="0" step="1000000" value={cap.equity} onChange={num('equity')} /></label>
      <label htmlFor="loan">Pinjaman (Rp)<input id="loan" type="number" inputMode="numeric" min="0" step="1000000" value={cap.loan} onChange={num('loan')} /></label>
      <label htmlFor="rate">Bunga pinjaman (% per tahun)<input id="rate" type="number" inputMode="decimal" min="0" max="100" step="0.5" value={cap.ratePct} onChange={num('ratePct')} disabled={cap.loan === 0} /></label>
      <label htmlFor="tenor">Tenor pinjaman (bulan)<input id="tenor" type="number" inputMode="numeric" min="0" max="120" step="1" value={cap.tenorMonths} onChange={num('tenorMonths')} disabled={cap.loan === 0} /></label>
      <label htmlFor="horizon">Rentang simulasi<select id="horizon" value={cap.horizonMonths} onChange={(e) => setCap((c) => ({ ...c, horizonMonths: Number(e.target.value) as 12 | 18 | 24 }))}><option value={12}>12 bulan</option><option value={18}>18 bulan</option><option value={24}>24 bulan</option></select></label>
    </div>
    <section className="ff-summary" aria-live="polite"><h2>Ringkasan modal</h2>
      <dl><div><dt>Total modal</dt><dd>{rupiah(cap.equity + cap.loan)}</dd></div><div><dt>{gap > 0 ? 'Kekurangan' : 'Kas awal setelah investasi'}</dt><dd className={gap > 0 ? 'is-bad' : ''}>{rupiah(Math.abs(gap))}</dd></div>
        {cap.loan > 0 && cap.tenorMonths > 0 && <><div><dt>Angsuran per bulan</dt><dd>{rupiah(installment)}</dd></div><div><dt>Total bunga</dt><dd>{rupiah(interest)}</dd></div></>}</dl>
      {gap > 0 && <button type="button" className="fh-secondary" onClick={() => setCap((c) => ({ ...c, loan: c.loan + Math.ceil(gap / 1_000_000) * 1_000_000, tenorMonths: c.tenorMonths || 12 }))}>Tutup selisih dengan pinjaman</button>}
      <p className="fh-caption">Angsuran memakai metode anuitas (sama setiap bulan) dan dihitung sebagai kas keluar selama tenor.</p></section>
    {error && <p className="fs-error" role="alert" tabIndex={-1} ref={errorRef}>{error}</p>}
    <div className="fs-actions"><button className="fh-primary" type="submit" value="next">Simpan & tinjau asumsi</button><button className="fh-secondary" type="submit" value="save">Simpan draft dulu</button></div>
  </form>;
}

function ReviewStep({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => boolean }) {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const built = buildFinanceInput(plan);
  const { sales, costs, capital, signal } = plan;
  if (!sales || !costs || !capital || !built.input) {
    return <div><h1>Asumsi belum lengkap</h1>{built.errors.map((e) => <p key={e}>{e}</p>)}<Link className="fh-primary" to={`${base}/${plan.id}`}>Lanjutkan rencana</Link></div>;
  }
  const customers = `${sales.customersLow}–${sales.customersHigh} per hari`;
  const salesSource = sales.source === 'lokasi' ? 'dari analisis lokasi' : sales.source === 'example' ? 'contoh' : 'diisi manual';
  const costsChanged = [...costs.investment, ...costs.fixed].filter((i) => i.source === 'manual').length + (Math.abs(costs.cogsRate - costs.defaultCogsRate) > 1e-9 ? 1 : 0);
  const rows: [string, string, string][] = [
    ['Jenis usaha', categoryLabel(plan.businessType!), 'pilihanmu'],
    ['Lokasi', plan.location, signal ? `skor ${signal.score} (${signal.scoreRange[0]}–${signal.scoreRange[1]}), keyakinan data ${Math.round(signal.confidence)}` : 'tanpa data lokasi'],
    ['Pelanggan', customers, salesSource],
    ['Harga rata-rata', rupiah(sales.price), sales.source === 'lokasi' || sales.source === 'manual' ? 'diisi' : 'contoh'],
    ['Hari buka', `${sales.days} hari/bulan`, 'diisi'],
    ['Ramp-up', `${built.input.rampMonths} bulan`, sales.rampMonths === undefined ? 'template kategori' : 'dari tekanan pesaing'],
    ['Investasi awal', rupiah(built.input.initialInvestment), costsChanged ? `${costsChanged} angka diubah, sisanya contoh` : 'contoh'],
    ['Biaya tetap', `${rupiah(built.input.fixedMonthly)}/bulan`, costsChanged ? 'sebagian diubah' : 'contoh'],
    ['HPP', `${Math.round(costs.cogsRate * 100)}% omzet`, Math.abs(costs.cogsRate - costs.defaultCogsRate) > 1e-9 ? 'diubah' : 'contoh'],
    ['Modal sendiri', rupiah(capital.equity), 'diisi'],
    ['Pinjaman', capital.loan > 0 ? `${rupiah(capital.loan)}, ${capital.ratePct}%/tahun, ${capital.tenorMonths} bulan` : 'tidak ada', 'diisi'],
    ['Rentang simulasi', `${capital.horizonMonths} bulan, ${built.input.runs.toLocaleString('id-ID')} skenario`, 'tetap'],
  ];
  function run() {
    if (built.errors.length > 0) return;
    const ok = onSave({ ...plan, status: 'simulated', step: 6, seed: plan.seed ?? seedFor(plan.id) });
    if (!ok) { setError('Simulasi belum tersimpan. Izinkan penyimpanan browser lalu coba lagi.'); return; }
    navigate(`${base}/${plan.id}/hasil`);
  }
  return <div className="ff-form">
    <div className="fh-heading"><h1>Tinjau asumsi sebelum simulasi</h1><p>Hasil hanya sebaik angka di bawah ini. Setiap baris menunjukkan dari mana angkanya.</p></div>
    {!signal && <p className="fs-example">Tanpa data lokasi: pelanggan tidak dihitung dari fasilitas sekitar. Hasil diberi label "tanpa data lokasi".</p>}
    <table className="ff-table"><caption className="sr-only">Asumsi rencana</caption><thead><tr><th scope="col">Asumsi</th><th scope="col">Nilai</th><th scope="col">Sumber</th></tr></thead><tbody>{rows.map(([k, v, s]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td><td><span className={`ff-badge ${s === 'contoh' ? 'is-contoh' : s.includes('diubah') || s === 'diisi' || s === 'diisi manual' ? 'is-manual' : 'is-literatur'}`}>{s}</span></td></tr>)}</tbody></table>
    {built.errors.length > 0 && <div className="fs-error" role="alert"><p>Perbaiki dulu:</p><ul>{built.errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
    {error && <p className="fs-error" role="alert">{error}</p>}
    <div className="fs-actions"><button className="fh-primary" type="button" disabled={built.errors.length > 0} onClick={run}>Jalankan simulasi</button>
      <Link className="fh-secondary" to={`${base}/${plan.id}/penjualan`}>Ubah penjualan</Link><Link className="fh-secondary" to={`${base}/${plan.id}/biaya`}>Ubah biaya</Link><Link className="fh-secondary" to={`${base}/${plan.id}/modal`}>Ubah modal</Link></div>
    <p className="fh-caption">Simulasi menggambarkan skenario berdasarkan asumsi di atas. Bukan jaminan hasil usaha.</p>
  </div>;
}
