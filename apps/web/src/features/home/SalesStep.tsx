import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { CATEGORY_TEMPLATES, DEMAND_MODEL, estimateCustomers } from '@framing/scoring';
import { exampleSales, isSalesAssumptions, monthlyRevenue, salesSource, type SalesAssumptions, type SalesKey } from './sales';
import './sales-step.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const number = (value: number) => new Intl.NumberFormat('id-ID').format(value);

export default function SalesStep({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => boolean }) {
  const [price, setPrice] = useState(String(plan.sales?.price ?? ''));
  const [low, setLow] = useState(String(plan.salesNeedsReview ? '' : plan.sales?.customersLow ?? ''));
  const [high, setHigh] = useState(String(plan.salesNeedsReview ? '' : plan.sales?.customersHigh ?? ''));
  const [days, setDays] = useState(String(plan.sales?.days ?? ''));
  const [source, setSource] = useState<SalesAssumptions['source']>(plan.salesNeedsReview ? 'manual' : plan.sales?.source ?? 'manual');
  const [error, setError] = useState('');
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
  const revenue = complete ? monthlyRevenue(assumptions) : null;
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
    return <div className="fh-field-origin"><span>{salesSource(assumptions, key)}</span>
      <button type="button" className="fh-field-reset" aria-label={'Kembalikan ke default ' + label}
        disabled={Boolean(({ price, customersLow: low, customersHigh: high, days })[key]) && defaults[key]?.value === assumptions[key]}
        onClick={() => resetField(key)}>Kembalikan ke default</button>
    </div>;
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!complete) {
      setError(Number(low) > Number(high) ? 'Pelanggan saat ramai harus sama atau lebih banyak daripada saat sepi. Sesuaikan kedua angka.' : 'Lengkapi semua isian dengan angka bulat yang valid. Harga harus lebih dari nol dan hari buka antara 1–31.');
      requestAnimationFrame(() => errorRef.current?.focus()); return;
    }
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const next = submitter instanceof HTMLButtonElement && submitter.value === 'next';
    if (!onSave({ ...plan, sales: assumptions, salesNeedsReview: false, step: Math.max(plan.step, next ? 4 : 3) })) {
      setError('Perkiraan belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Isianmu tetap ada di halaman ini.');
      requestAnimationFrame(() => errorRef.current?.focus()); return;
    }
    setSaved(true); setError('');
    if (next) navigate(`/beranda/rencana/${plan.id}`, { state: { notice: 'Perkiraan penjualan tersimpan. Sekarang lengkapi biaya usahamu.' } });
  }
  if (!plan.locationConfirmed) return <section><h1>Tentukan lokasi terlebih dahulu</h1><p>Konfirmasi titik dan alamat usaha sebelum menyusun perkiraan penjualan.</p><Link className="fh-primary" to={`/beranda/rencana/${plan.id}/lokasi`}>Pilih lokasi usaha<Arrow /></Link></section>;
  return <section className="fs-sales-step">
    <Link className="fh-back" to={`/beranda/rencana/${plan.id}/lokasi`}><Arrow back />Kembali ke lokasi</Link>
    <p className="fh-step-label">Langkah 3 dari 6 · Perkiraan penjualan</p>
    <progress value={3} max={6} aria-label="Langkah 3 dari 6" />
    <div className="fh-heading"><h1>Berapa penjualan yang kamu perkirakan?</h1><p>Mulai dari harga dan pelanggan harian. Semua angka bisa kamu ubah nanti.</p></div>
    <p className="fs-location"><strong>{plan.name}</strong><span>{plan.location}</span></p>
    <form className="fs-workspace" onSubmit={submit} onChange={() => { setSaved(false); setError(''); }}>
      <div className="fh-form fs-inputs">
        {estimate && plan.signal ? <div className="fs-help"><p>Perkiraan dari lokasimu</p><button type="button" className="fh-primary" onClick={fromLocation}>Isi pelanggan dari lokasi</button><span>{estimate.low}–{estimate.high} pelanggan per hari. Dari skor permintaan {Math.round(plan.signal.demandFit)}, pesaing mengambil porsi sehingga pangsa tersisa {Math.round(estimate.share * 100)}%, ramp-up {estimate.rampMonths} bulan. Rentangnya selebar ±{Math.round(estimate.halfWidth * 100)}% karena keyakinan data {Math.round(plan.signal.confidence)}/100. Ini asumsi simulasi: kapasitas {template?.capacityPerDay} pelanggan/hari × permintaan × pangsa (tekanan pesaing {DEMAND_MODEL.competitionK}). Angkanya bisa kamu ubah.</span></div> : <p className="fs-example">Tanpa data lokasi: isi pelanggan sendiri atau gunakan contoh. Hasil akhir akan diberi label "tanpa data lokasi".</p>}
        <div className="fs-help"><p>Belum punya perkiraan?</p><button type="button" className="fh-secondary" onClick={help}>Bantu perkirakan</button><span>Mengisi bagian kosong dengan contoh awal. Isianmu tetap dipertahankan.</span></div>
        {helped && <p className="fs-help-result" role="status">{source === 'example' ? 'Contoh awal sudah diisi. Sesuaikan dengan rencana usahamu.' : 'Semua isian sudah terisi. Kamu bisa mengubahnya langsung.'}</p>}
        {source === 'lokasi' && <p className="fs-example">Pelanggan diisi dari analisis lokasi. Jika kamu mengubah angkanya, label berganti menjadi manual.</p>}
        {source === 'example' && <p className="fs-example">Menggunakan contoh awal, termasuk jika sudah kamu ubah. Angka ini bukan hasil analisis lokasi atau patokan usaha sejenis.</p>}
        <label htmlFor="sales-price">Harga jual rata-rata per transaksi (Rp)<input id="sales-price" type="number" inputMode="numeric" min="1" max="1000000000" step="1" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Misalnya, 20000" aria-describedby="sales-price-hint" /><span id="sales-price-hint">Rata-rata total belanja dalam satu transaksi, bukan harga satu barang.</span></label>{origin('price', 'harga jual')}
        <fieldset className="fs-customers"><legend>Pelanggan per hari</legend><p id="sales-customers-hint">Gunakan rentang untuk mewakili hari sepi sampai ramai. Diasumsikan satu pelanggan bertransaksi satu kali per hari.</p><div className="fs-customer-fields">
          <label htmlFor="sales-low">Saat sepi<input id="sales-low" type="number" inputMode="numeric" min="0" max="100000" step="1" required value={low} onChange={(e) => { setLow(e.target.value); if (source === 'lokasi') { setSource('manual'); setRamp(undefined); } }} placeholder="Misalnya, 10" aria-describedby="sales-customers-hint sales-order-hint" /></label>{origin('customersLow', 'pelanggan saat sepi')}
          <label htmlFor="sales-high">Saat ramai<input id="sales-high" type="number" inputMode="numeric" min="0" max="100000" step="1" required value={high} onChange={(e) => { setHigh(e.target.value); if (source === 'lokasi') { setSource('manual'); setRamp(undefined); } }} placeholder="Misalnya, 30" aria-describedby="sales-customers-hint sales-order-hint" /></label>{origin('customersHigh', 'pelanggan saat ramai')}
        </div><p id="sales-order-hint">Angka saat ramai harus sama atau lebih besar daripada saat sepi.</p></fieldset>
        <label htmlFor="sales-days">Hari buka per bulan<input id="sales-days" type="number" inputMode="numeric" min="1" max="31" step="1" required value={days} onChange={(e) => setDays(e.target.value)} placeholder="Misalnya, 26" /><span>Masukkan 1–31 hari, setelah memperhitungkan hari libur.</span></label>{origin('days', 'hari buka')}
      </div>
      <div className="fs-result-column">
        <section className="fs-revenue" aria-labelledby="sales-revenue-title"><h2 id="sales-revenue-title">Gambaran omzet bulanan</h2><p>Omzet adalah pendapatan penjualan sebelum dikurangi biaya.</p>
          <div className="fs-revenue-values" aria-live="polite" aria-atomic="true">{revenue ? <dl><div><dt>Jika sepi</dt><dd><span>Rp </span><span>{number(revenue.low)}</span></dd></div><div><dt>Jika ramai</dt><dd><span>Rp </span><span>{number(revenue.high)}</span></dd></div></dl> : <p className="fs-empty">Lengkapi empat isian untuk melihat rentang omzetmu.</p>}</div>
          {revenue && <p className="fs-equation">{money(assumptions.price)} × {number(assumptions.customersLow)}–{number(assumptions.customersHigh)} pelanggan × {assumptions.days} hari</p>}
          <p className="fs-caveat">Rentang ini menganggap jumlah pelanggan harian tetap pada batas sepi atau ramai selama hari buka. Ini perkiraan berdasarkan isianmu, bukan jaminan pendapatan.</p>
        </section>
        <div className="fs-actions">
          {error && <p className="fs-error" role="alert" tabIndex={-1} ref={errorRef}>{error}</p>}
          {saved && <p className="fs-saved" role="status">Perkiraan tersimpan di draft perangkat ini.</p>}
          <button className="fh-primary" type="submit" value="next">Simpan & lanjut ke biaya<Arrow /></button>
          <button className="fh-secondary" type="submit" value="save">Simpan draft dulu</button>
          <Link className="fs-home" to="/beranda">Kembali ke Beranda</Link>
          <p className="fh-caption">Perubahan tersimpan setelah kamu menekan salah satu tombol simpan.</p>
        </div>
      </div>
    </form>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
