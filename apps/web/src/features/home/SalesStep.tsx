import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { CATEGORY_TEMPLATES, DEMAND_MODEL, estimateCustomers } from '@framing/scoring';
import { exampleSales, isSalesAssumptions, monthlyRevenue, salesSource, type SalesAssumptions, type SalesKey } from './sales';
import { DraftButton, PlanStepper, StepActions } from './StepChrome';
import { refuse } from './refuse';
import { Toast } from './Toast';
import './step-buttons.css';
import './know-card.css';
import './sales-step.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const number = (value: number) => new Intl.NumberFormat('id-ID').format(value);

const ICONS = {
  wallet: 'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11M16 13.5h.01',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6.5 6.5 0 0 1 3.5 6',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  help: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
};

/** Short wording for this page; the stored source labels (also used elsewhere) stay as they are. */
function originTag(source: string) {
  if (source === 'Manual') return null;
  if (source.startsWith('Manual')) return 'Sudah kamu ubah';
  return source === 'Dari analisis lokasi' ? 'Dari lokasi' : 'Angka sementara';
}

/** One question per card: an icon header on a soft tray, the answer on a white sheet. */
function card(icon: keyof typeof ICONS, title: ReactNode, children: ReactNode, labelledBy?: string) {
  return <section className={icon === 'help' ? 'fs-card is-help' : 'fs-card'} role={labelledBy ? 'group' : undefined} aria-labelledby={labelledBy}>
    <header><span className="fs-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[icon]} /></svg></span><h2 id={labelledBy}>{title}</h2></header>
    <div className="fs-card-body">{children}</div>
  </section>;
}

/** Input with its unit written inside the box, so the question never needs "(Rp)". */
function unit(input: ReactNode, before?: string, after?: string) {
  return <div className="fs-field">{before && <span aria-hidden="true">{before}</span>}{input}{after && <span aria-hidden="true">{after}</span>}</div>;
}

export default function SalesStep({ plan, onSave, resultDock }: { plan: Plan; onSave: (plan: Plan) => boolean; resultDock?: HTMLElement | null }) {
  const [price, setPrice] = useState(String(plan.sales?.price ?? ''));
  const [low, setLow] = useState(String(plan.salesNeedsReview ? '' : plan.sales?.customersLow ?? ''));
  const [high, setHigh] = useState(String(plan.salesNeedsReview ? '' : plan.sales?.customersHigh ?? ''));
  const [days, setDays] = useState(String(plan.sales?.days ?? ''));
  const [source, setSource] = useState<SalesAssumptions['source']>(plan.salesNeedsReview ? 'manual' : plan.sales?.source ?? 'manual');
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [helped, setHelped] = useState(false);
  const [defaults, setDefaults] = useState(plan.sales?.defaults ?? {});
  const [ramp, setRamp] = useState<number | undefined>(plan.sales?.rampMonths);
  const template = plan.businessType ? CATEGORY_TEMPLATES[plan.businessType] : undefined;
  const estimate = plan.businessType && plan.signal ? estimateCustomers(plan.businessType, plan.signal) : undefined;
  const navigate = useNavigate();
  const errorRef = useRef<HTMLParagraphElement>(null);
  const assumptions: SalesAssumptions = { price: Number(price), customersLow: Number(low), customersHigh: Number(high), days: Number(days), source, ...(Object.keys(defaults).length > 0 ? { defaults } : {}), ...(ramp === undefined ? {} : { rampMonths: ramp }) };
  const complete = [price, low, high, days].every((value) => value.trim() !== '') && isSalesAssumptions(assumptions);
  // Each side of the card fills in as soon as its own three numbers are there.
  const filled = (value: string, min: number, max: number) => value.trim() !== '' && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max;
  const monthly = (customers: string) => filled(price, 1, 1_000_000_000) && filled(days, 1, 31) && filled(customers, 0, 100_000) ? Number(price) * Number(customers) * Number(days) : null;
  const revenue = complete ? monthlyRevenue(assumptions) : { low: monthly(low), high: monthly(high) };
  /** One line per thing to fix, naming the question it belongs to. */
  function problems() {
    const list: string[] = [];
    if (!price.trim()) list.push('Belum mengisi rata-rata nilai pembelian');
    else if (!filled(price, 1, 1_000_000_000)) list.push('Rata-rata nilai pembelian harus angka bulat lebih dari 0');
    if (!low.trim() && !high.trim()) list.push('Belum mengisi pembeli dalam sehari');
    else if (!low.trim()) list.push('Belum mengisi pembeli dalam sehari saat sepi');
    else if (!high.trim()) list.push('Belum mengisi pembeli dalam sehari saat ramai');
    else if (!filled(low, 0, 100_000) || !filled(high, 0, 100_000)) list.push('Pembeli dalam sehari harus angka bulat, 0 sampai 100.000');
    else if (Number(low) > Number(high)) list.push('Pembeli saat ramai harus sama atau lebih banyak dari saat sepi');
    if (!days.trim()) list.push('Belum mengisi hari buka dalam sebulan');
    else if (!filled(days, 1, 31)) list.push('Hari buka harus 1 sampai 31');
    return list.length ? list : ['Ada isian yang belum benar'];
  }
  const stored = [plan.sales?.price, plan.salesNeedsReview ? undefined : plan.sales?.customersLow, plan.salesNeedsReview ? undefined : plan.sales?.customersHigh, plan.sales?.days];
  const unsaved = [price, low, high, days].some((value, index) => value !== String(stored[index] ?? ''));
  function help() {
    const example = exampleSales(plan.category);
    if (template) { example.price = template.price; example.days = template.daysPerMonth; }
    const inputs = { price, customersLow: low, customersHigh: high, days };
    const empty = (Object.keys(inputs) as SalesKey[]).filter((key) => !inputs[key]);
    setDefaults((previous) => ({ ...previous, ...Object.fromEntries(empty.map((key) => [key, { value: example[key], source: 'example' }])) }));
    let filled = false;
    if (!price) { setPrice(String(example.price)); filled = true; }
    if (!low) { setLow(String(example.customersLow)); filled = true; }
    if (!high) { setHigh(String(example.customersHigh)); filled = true; }
    if (!days) { setDays(String(example.days)); filled = true; }
    if (filled) { setSource('example'); setSaved(false); }
    setHelped(true); setError('');
  }
  function fromLocation() {
    if (!estimate || !template) return;
    setLow(String(estimate.low)); setHigh(String(estimate.high)); setSource('lokasi'); setRamp(estimate.rampMonths);
    setDefaults((previous) => ({
      ...previous,
      customersLow: { value: estimate.low, source: 'lokasi' },
      customersHigh: { value: estimate.high, source: 'lokasi' },
      ...(!price ? { price: { value: template.price, source: 'example' } } : {}),
      ...(!days ? { days: { value: template.daysPerMonth, source: 'example' } } : {}),
    }));
    if (!price) setPrice(String(template.price));
    if (!days) setDays(String(template.daysPerMonth));
    setSaved(false); setError(''); setHelped(false);
  }
  function resetField(key: SalesKey) {
    const example = { ...exampleSales(plan.category), ...(template ? { price: template.price, days: template.daysPerMonth } : {}) };
    const fromMap = estimate && (key === 'customersLow' || key === 'customersHigh');
    const baseline = defaults[key] ?? (fromMap
      ? { value: key === 'customersLow' ? estimate.low : estimate.high, source: 'lokasi' as const }
      : { value: example[key], source: 'example' as const });
    const setters = { price: setPrice, customersLow: setLow, customersHigh: setHigh, days: setDays };
    setters[key](String(baseline.value));
    const next = { ...defaults, [key]: baseline };
    setDefaults(next);
    const nextLow = key === 'customersLow' ? baseline.value : Number(low);
    const nextHigh = key === 'customersHigh' ? baseline.value : Number(high);
    const bothFromMap = next.customersLow?.source === 'lokasi' && next.customersHigh?.source === 'lokasi'
      && nextLow === next.customersLow.value && nextHigh === next.customersHigh.value;
    setSource(bothFromMap ? 'lokasi' : Object.values(next).some((entry) => entry.source === 'example') ? 'example' : 'manual');
    setRamp(bothFromMap ? estimate?.rampMonths : undefined);
    setSaved(false);
  }
  function origin(key: SalesKey, label: string) {
    const changed = defaults[key] !== undefined && defaults[key]?.value !== assumptions[key];
    const tag = originTag(salesSource(assumptions, key));
    if (!tag && !changed) return null;
    return <div className="fh-field-origin">{tag && <span className="fs-tag">{tag}</span>}
      {changed && <button type="button" className="fh-field-reset" aria-label={'Kembalikan angka awal ' + label}
        onClick={() => resetField(key)}>Kembalikan angka awal</button>}
    </div>;
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const next = submitter instanceof HTMLButtonElement && submitter.value === 'next';
    if (!complete) {
      setWarnings(problems());
      const reversed = low.trim() !== '' && high.trim() !== '' && Number(low) > Number(high);
      const form = event.currentTarget;
      const empty = Array.from(form.querySelectorAll<HTMLInputElement>('input[required]')).find((input) => input.value === '');
      refuse(form, empty ?? form.querySelector<HTMLInputElement>(reversed ? '#sales-high' : 'input:invalid'), submitter);
      return;
    }
    if (!onSave({ ...plan, sales: assumptions, salesNeedsReview: false, step: Math.max(plan.step, next ? 4 : 3) })) {
      setError('Perkiraan belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Isianmu tetap ada di halaman ini.');
      requestAnimationFrame(() => errorRef.current?.focus()); return;
    }
    setSaved(true); setError(''); setWarnings([]);
    if (next) navigate(`/beranda/rencana/${plan.id}/biaya`, { state: { notice: 'Perkiraan penjualan tersimpan. Sekarang lengkapi biaya usahamu.' } });
  }
  // Both revenue bars share one scale, so their lengths can be compared.
  const top = Math.max(revenue.low ?? 0, revenue.high ?? 0);
  const share = (value: number | null) => ({ width: value !== null && top > 0 ? `${value / top * 100}%` : '0%' });
  function customersChanged(set: (value: string) => void, value: string) {
    set(value);
    if (source === 'lokasi') { setSource('manual'); setRamp(undefined); }
  }
  const resultCard = (
    <section className="fs-revenue" aria-labelledby="sales-revenue-title">
      <h2 id="sales-revenue-title">Cashflow per bulan</h2>
      <p className="fs-revenue-sub">Perkiraan, sebelum dipotong biaya</p>
      {/* Same shape before and after the numbers arrive, so the card never sits there as a stub. */}
      <div className="fs-revenue-values" aria-live="polite" aria-atomic="true"><dl>
        {([['Saat sepi', revenue.low], ['Saat ramai', revenue.high]] as const).map(([name, value]) => <div key={name}><dt>{name}</dt><dd className={value === null ? 'is-pending' : undefined}>{value === null ? 'Belum dihitung' : `Rp ${number(value)}`}</dd><i aria-hidden="true"><b style={share(value)} /></i></div>)}
      </dl></div>
      <div className="fs-equation"><p>Dihitung dari perkalian</p><ul>
        <li>Rata-rata pembelian<strong>{filled(price, 1, 1_000_000_000) ? money(Number(price)) : 'Belum diisi'}</strong></li>
        <li>Pembeli per hari<strong>{low.trim() || high.trim() ? `${low.trim() ? number(Number(low)) : '…'}–${high.trim() ? number(Number(high)) : '…'} orang` : 'Belum diisi'}</strong></li>
        <li>Hari buka<strong>{days.trim() ? `${days} hari` : 'Belum diisi'}</strong></li>
      </ul></div>
    </section>
  );
  if (!plan.locationConfirmed) return <section><h1>Tentukan lokasi terlebih dahulu</h1><p>Konfirmasi titik dan alamat usaha sebelum menyusun perkiraan penjualan.</p><Link className="fh-primary" to={`/beranda/rencana/${plan.id}/lokasi`}>Pilih lokasi usaha<Arrow /></Link></section>;
  return <section className="fs-sales-step">
    <PlanStepper plan={plan} current={3} />
    <div className="fh-heading"><h1>Kira-kira, berapa penjualanmu?</h1></div>
    {plan.salesNeedsReview && <p className="fs-alert" role="status">Lokasi usaha berubah, jadi jumlah pembeli dikosongkan. Isi lagi untuk titik yang baru.</p>}
    <form className="fs-workspace" data-unsaved={unsaved} noValidate onSubmit={submit} onChange={() => { setSaved(false); setError(''); }}>
      <div className="fs-columns">
      <div className="fh-form fs-inputs">
        {card('help', 'Belum tahu angkanya?', <>
          {estimate && plan.signal && <div className="fs-option">
            <p><strong>{estimate.low}–{estimate.high} pembeli per hari</strong>Perkiraan dari analisis lokasimu.</p>
            <button type="button" className="fs-pill" onClick={fromLocation}>Pakai angka lokasi</button>
            <details className="fs-how"><summary>Cara menghitungnya</summary><p>Skor peminat di lokasimu {Math.round(plan.signal.demandFit)}. Sebagian pembeli pergi ke pesaing, jadi bagianmu tinggal {Math.round(estimate.share * 100)}%. Penjualan butuh {estimate.rampMonths} bulan untuk mencapai angka normal. Angkanya diberi jarak ±{Math.round(estimate.halfWidth * 100)}% karena nilai kelengkapan data lokasinya {Math.round(plan.signal.confidence)} dari 100. Cara hitungnya: paling banyak {template?.capacityPerDay} pembeli per hari × skor peminat × bagianmu (angka pengaruh pesaing {DEMAND_MODEL.competitionK}).</p></details>
          </div>}
          <div className="fs-option">
            <p><strong>Pakai angka sementara</strong></p>
            <button type="button" className="fs-pill" onClick={help}>Isi angka sementara</button>
          </div>
          {helped && <p className="fs-text" role="status">{source === 'example' ? 'Angka sementara sudah diisi. Sesuaikan dengan rencanamu.' : 'Semua kotak sudah terisi. Kamu bisa langsung mengubahnya.'}</p>}
          {source === 'lokasi' && <p className="fs-notice">Jumlah pembeli diisi dari analisis lokasi. Kalau kamu ubah, angkanya dianggap isianmu sendiri.</p>}
          {source === 'example' && <p className="fs-notice">Kamu memakai angka sementara, termasuk yang sudah diubah. Ini bukan dari data lokasimu atau usaha sejenis.</p>}
        </>)}
        {card('wallet', <label htmlFor="sales-price">Berapa rata-rata nilai pembelian?</label>, <>
          {unit(<input id="sales-price" type="number" inputMode="numeric" min="1" max="1000000000" step="1" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="20000" aria-describedby={Number(price) > 0 ? 'sales-price-hint' : undefined} />, 'Rp')}
          {Number(price) > 0 && <p className="fs-text" id="sales-price-hint">Terbaca <strong>{money(Number(price))}</strong></p>}
          {origin('price', 'harga jual')}
        </>)}
        {card('calendar', <label htmlFor="sales-days">Buka berapa hari dalam sebulan?</label>, <>
          {unit(<input id="sales-days" type="number" inputMode="numeric" min="1" max="31" step="1" required value={days} onChange={(e) => setDays(e.target.value)} placeholder="26" />, undefined, 'hari')}
          {origin('days', 'hari buka')}
        </>)}
        {card('people', 'Berapa pembeli dalam sehari?', <>
          <div className="fs-customer-fields">
            <div><label htmlFor="sales-low">Saat sepi</label>{unit(<input id="sales-low" type="number" inputMode="numeric" min="0" max="100000" step="1" required value={low} onChange={(e) => customersChanged(setLow, e.target.value)} placeholder="10" />, undefined, 'orang')}{origin('customersLow', 'pelanggan saat sepi')}</div>
            <div><label htmlFor="sales-high">Saat ramai</label>{unit(<input id="sales-high" type="number" inputMode="numeric" min="0" max="100000" step="1" required value={high} onChange={(e) => customersChanged(setHigh, e.target.value)} placeholder="30" />, undefined, 'orang')}{origin('customersHigh', 'pelanggan saat ramai')}</div>
          </div>
        </>, 'sales-customers-title')}
      </div>
      {resultDock ? createPortal(<div className="fs-sales-step">{resultCard}</div>, resultDock) : <div className="fs-result-column">{resultCard}</div>}
      </div>
      {/* Always open and in the normal page flow: inside the sticky result column it slid under the action bar. */}
      <section className="fs-know" aria-labelledby="sales-know-title">
        <h2 id="sales-know-title">Hal yang perlu kamu tahu</h2>
        <ul>
          <li>Angka sepi atau ramai dianggap sama setiap hari selama kamu buka.</li>
          <li>Ini perkiraan dari isianmu, bukan jaminan pendapatan.</li>
          <li>Perubahan baru tersimpan setelah kamu menekan tombol lanjut atau simpan draft.</li>
        </ul>
      </section>
      <Toast messages={warnings} onClose={() => setWarnings([])} />
      <StepActions status={<>{error && <p className="fs-error" role="alert" tabIndex={-1} ref={errorRef}>{error}</p>}{saved && <p className="fs-saved" role="status">Perkiraan tersimpan sebagai draf di perangkat ini.</p>}</>}>
        <button className="fh-primary" type="submit" value="next">Simpan & lanjut ke biaya<Arrow /></button>
        <DraftButton />
      </StepActions>
    </form>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
