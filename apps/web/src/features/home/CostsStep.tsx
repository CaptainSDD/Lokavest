import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { isSalesAssumptions } from './sales';
import { costKeys, investmentKeys, fixedKeys, initialCostFields, categoryCostDefaults, costSource, isCostAssumptions, costSummary, type CostKey, type CostAssumptions } from './costs';
import { DraftButton, PlanStepper, StepActions } from './StepChrome';
// The layout, cards and buttons are the sales step's own, so the two steps cannot drift apart.
import './sales-step.css';
import './costs-step.css';
import './step-buttons.css';
import './know-card.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const fields: Record<CostKey, { label: string; hint?: string }> = {
  equipment: { label: 'Peralatan', hint: 'Mesin, meja, kursi, atau alat kerja.' },
  renovation: { label: 'Renovasi dan persiapan' },
  deposit: { label: 'Uang jaminan sewa', hint: 'Uang titipan ke pemilik tempat yang bisa kembali. Sewa bulanan diisi di bagian rutin.' },
  hpp: { label: 'Modal bahan atau barang', hint: 'Bahan, barang yang dijual, kemasan, atau biaya lain untuk satu pembelian. Jangan diisi lagi di biaya bulanan.' },
  rent: { label: 'Sewa tempat', hint: 'Kalau bayarnya per tahun, bagi 12.' },
  wages: { label: 'Gaji karyawan' },
  utilities: { label: 'Listrik dan air' },
  internet: { label: 'Internet' },
  other: { label: 'Biaya rutin lainnya', hint: 'Misalnya, langganan aplikasi atau iuran.' },
};

const ICONS = {
  help: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  store: 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-6h4v6',
  tag: 'M3 12V3h9l9 9-9 9zM7.5 7.5h.01',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
};

/** Short wording for this page; the stored source labels (also used elsewhere) stay as they are. */
function originTag(source: string) {
  if (source === 'Manual') return null;
  return source.startsWith('Manual') ? 'Sudah kamu ubah' : 'Angka contoh';
}

/** One topic per card: an icon header on a soft tray, the answers on a white sheet. */
function card(icon: keyof typeof ICONS, id: string, title: string, children: ReactNode) {
  return <section className="fs-card" role="group" aria-labelledby={id}>
    <header><span className="fs-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[icon]} /></svg></span><h2 id={id}>{title}</h2></header>
    <div className="fs-card-body">{children}</div>
  </section>;
}

export default function CostsStep({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => boolean }) {
  const [values, setValues] = useState(() => initialCostFields(plan));
  const [defaults, setDefaults] = useState(plan.costs?.defaults ?? {});
  const example = categoryCostDefaults(plan.businessType, plan.category);
  const legacyExample = plan.costs?.source === 'example' && !plan.costs.defaults;
  const source = Object.keys(defaults).length > 0 || legacyExample ? 'example' : 'manual';
  const [helped, setHelped] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const errorRef = useRef<HTMLParagraphElement>(null);
  const navigate = useNavigate();
  const costs = { ...Object.fromEntries(costKeys.map((key) => [key, Number(values[key])])), source, ...(legacyExample && Object.keys(defaults).length === 0 ? {} : { defaults }) } as CostAssumptions;
  const complete = costKeys.every((key) => values[key].trim() !== '') && isCostAssumptions(costs);
  const summary = complete && isSalesAssumptions(plan.sales) ? costSummary(costs, plan.sales) : null;
  const investment = investmentKeys.every((key) => values[key].trim() !== '' && Number.isInteger(Number(values[key])) && Number(values[key]) >= 0 && Number(values[key]) <= 1_000_000_000_000)
    ? investmentKeys.reduce((sum, key) => sum + Number(values[key]), 0) : null;
  function help() {
    const blank = costKeys.filter((key) => !values[key].trim());
    if (blank.length) { setValues((previous) => ({ ...previous, ...Object.fromEntries(blank.map((key) => [key, String(example[key])])) })); setDefaults((previous) => ({ ...previous, ...Object.fromEntries(blank.map((key) => [key, example[key]])) })); setSaved(false); }
    setHelped(true); setError('');
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!complete) { setError('Isi semua kotak dengan angka bulat, paling kecil 0. Kalau biayanya tidak ada, isi 0.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const next = submitter instanceof HTMLButtonElement && submitter.value === 'next';
    if (!onSave({ ...plan, costs, rent: costs.rent, operating: fixedKeys.filter((key) => key !== 'rent').reduce((sum, key) => sum + costs[key], 0), step: Math.max(plan.step, next ? 5 : 4) })) {
      setError('Biaya belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Isianmu tetap ada di halaman ini.'); requestAnimationFrame(() => errorRef.current?.focus()); return;
    }
    setSaved(true); setError('');
    if (next) navigate(`/beranda/rencana/${plan.id}/modal`, { state: { notice: 'Biaya tersimpan. Lengkapi modal dan pinjamanmu.' } });
  }
  function field(key: CostKey) {
    const info = fields[key];
    const tag = originTag(costSource(costs, key));
    const changed = defaults[key] !== undefined && values[key] !== String(defaults[key]);
    const amount = Number(values[key]);
    return <div className="fc-cost-field" key={key}>
      <label htmlFor={`cost-${key}`}>{info.label}</label>
      <div className="fs-field"><span aria-hidden="true">Rp</span><input id={`cost-${key}`} type="number" inputMode="numeric" min="0" max={key === 'hpp' ? 1000000000 : 1000000000000} step="1" required value={values[key]} onChange={(event) => { setValues({ ...values, [key]: event.target.value }); setSaved(false); setError(''); }} placeholder="0 kalau tidak ada" aria-describedby={info.hint ? `cost-${key}-hint` : undefined} /></div>
      {/* Number inputs have no thousands separators, so the amount is read back to catch a missing or extra zero. */}
      {values[key].trim() !== '' && Number.isFinite(amount) && amount >= 1000 && <p className="fs-text">Terbaca <strong>{money(amount)}</strong></p>}
      {info.hint && <p className="fs-text" id={`cost-${key}-hint`}>{info.hint}</p>}
      {(tag || changed) && <div className="fh-field-origin">{tag && <span className="fs-tag">{tag}</span>}
        {changed && <button className="fh-field-reset" type="button" aria-label={'Kembalikan angka awal ' + info.label}
          onClick={() => {
            const value = defaults[key] ?? example[key];
            setDefaults({ ...defaults, [key]: value });
            setValues({ ...values, [key]: String(value) });
            setSaved(false);
          }}>Kembalikan angka awal</button>}
      </div>}
    </div>;
  }
  function month(title: string, scenario: { revenue: number; hpp: number; fixed: number; profit: number }) {
    const loss = scenario.profit < 0;
    return <section className={`fc-month${loss ? ' is-bad' : ''}`} aria-label={title}>
      <h3>{title}<span>{loss ? 'Rugi' : 'Untung'}</span></h3>
      <p>{money(Math.abs(scenario.profit))}</p>
      <dl>
        <div><dt>Uang masuk</dt><dd>{money(scenario.revenue)}</dd></div>
        <div><dt>Modal bahan atau barang</dt><dd>− {money(scenario.hpp)}</dd></div>
        <div><dt>Biaya rutin</dt><dd>− {money(scenario.fixed)}</dd></div>
      </dl>
    </section>;
  }
  if (!plan.locationConfirmed || plan.salesNeedsReview || !isSalesAssumptions(plan.sales)) return <section className="fc-costs-step"><h1>Isi perkiraan penjualan dulu</h1><p>Untuk menghitung biaya, lokasi harus sudah dikonfirmasi dan perkiraan penjualan sudah tersimpan.</p><Link className="fh-primary" to={`/beranda/rencana/${plan.id}/penjualan`}>Ke perkiraan penjualan<Arrow /></Link></section>;
  return <section className="fs-sales-step fc-costs-step">
    <PlanStepper plan={plan} current={4} />
    <div className="fh-heading"><h1>Kira-kira, berapa biaya usahamu?</h1><p>Kalau suatu biaya tidak ada, isi 0.</p></div>
    <form className="fs-workspace" onSubmit={submit}>
      <div className="fs-columns">
      <div className="fh-form fs-inputs">
        {card('help', 'costs-help-title', 'Belum tahu angkanya?', <>
          <div className="fs-option">
            <p><strong>Pakai angka contoh</strong>Hanya kotak yang masih kosong yang diisi.</p>
            <button type="button" className="fs-pill" onClick={help}>Isi dengan contoh</button>
          </div>
          {helped && <p className="fs-text" role="status">{source === 'example' ? 'Angka contoh sudah diisi. Sesuaikan dengan usahamu.' : 'Semua kotak sudah terisi. Kamu bisa langsung mengubahnya.'}</p>}
          {source === 'example' && <p className="fs-notice">Kamu memakai angka contoh, termasuk yang sudah diubah. Ini hanya gambaran, bukan harga pasar atau saran biaya.</p>}
          {!plan.costs && (plan.rent !== undefined || plan.operating !== undefined) && <p className="fs-notice">Biaya dari draft lama tetap dipakai: sewa masuk ke Sewa tempat, dan jumlah biaya lain masuk ke Biaya rutin lainnya. Saat merincinya, jangan isi biaya yang sama dua kali.</p>}
        </>)}
        {card('store', 'costs-opening-title', 'Dibayar sekali, sebelum buka', investmentKeys.map(field))}
        {card('tag', 'costs-unit-title', 'Modal untuk satu pembeli', field('hpp'))}
        {card('calendar', 'costs-monthly-title', 'Dibayar rutin tiap bulan', <>
          <p className="fs-text">Tetap dibayar walaupun usaha sedang sepi.</p>
          {fixedKeys.map(field)}
        </>)}
      </div>
      <div className="fs-result-column">
        <section className="fs-revenue" aria-labelledby="cost-summary-title">
          <h2 id="cost-summary-title">Hasil per bulan</h2>
          <p className="fs-revenue-sub">Sebelum dipotong cicilan dan pajak</p>
          <div className="fc-opening"><span>Uang yang perlu ada sebelum buka</span><strong className={investment === null ? 'is-pending' : undefined}>{investment === null ?'Isi tiga biaya sebelum buka.' : money(investment)}</strong></div>
          <div className="fc-live" aria-live="polite" aria-atomic="true">{summary
            ? <>{month('Saat sepi', summary.low)}{month('Saat ramai', summary.high)}</>
            : <p className="fs-empty">Isi semua kotak untuk melihat untung atau rugi. Kotak kosong belum dihitung 0.</p>}</div>
          <div className="fc-from-sales">
            <p>{money(plan.sales.price)} × {plan.sales.customersLow}–{plan.sales.customersHigh} pembeli × {plan.sales.days} hari</p>
            <Link to={`/beranda/rencana/${plan.id}/penjualan`}>Ubah penjualan</Link>
          </div>
        </section>
      </div>
      </div>
      <section className="fs-know" aria-labelledby="costs-know-title">
        <h2 id="costs-know-title">Hal yang perlu kamu tahu</h2>
        <ul>
          <li>Untung atau rugi dihitung dari uang masuk dikurangi modal bahan atau barang dan biaya rutin.</li>
          <li>Belum dipotong pajak, bunga pinjaman, dan penurunan nilai peralatan. Biaya sebelum buka tidak dipotong lagi di sini.</li>
          <li>Uang sebelum buka sudah termasuk jaminan sewa, tetapi belum termasuk stok awal dan uang cadangan.</li>
          <li>Hasil ini belum menunjukkan sisa uang tunai, kapan modal kembali, atau apakah usahamu layak.</li>
          <li>Perubahan baru tersimpan setelah kamu menekan tombol lanjut atau simpan draft.</li>
        </ul>
      </section>
      <StepActions status={<>{error && <p ref={errorRef} tabIndex={-1} className="fs-error fc-error" role="alert">{error}</p>}{saved && <p className="fs-saved" role="status">Biaya tersimpan sebagai draf di perangkat ini.</p>}</>}>
        <button className="fh-primary" type="submit" value="next">Simpan & lanjut ke modal<Arrow /></button>
        <DraftButton />
      </StepActions>
    </form>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
