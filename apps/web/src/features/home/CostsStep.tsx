import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { isSalesAssumptions } from './sales';
import { costKeys, investmentKeys, fixedKeys, initialCostFields, categoryCostDefaults, costSource, isCostAssumptions, costSummary, type CostKey, type CostAssumptions } from './costs';
import './costs-step.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const fields: Record<CostKey, { label: string; hint?: string }> = {
  equipment: { label: 'Peralatan (Rp)', hint: 'Mesin, furnitur, atau alat kerja yang dibeli sebelum buka.' },
  renovation: { label: 'Renovasi dan persiapan (Rp)' },
  deposit: { label: 'Deposit sewa (Rp)', hint: 'Jaminan sewa yang dapat dikembalikan. Sewa rutin masuk biaya bulanan.' },
  hpp: { label: 'HPP rata-rata per transaksi (Rp)', hint: 'Bahan, barang terjual, kemasan, atau biaya langsung untuk satu transaksi. Jangan masukkan lagi pada biaya tetap.' },
  rent: { label: 'Sewa tempat per bulan (Rp)', hint: 'Jika dibayar tahunan, bagi total sewa dengan 12.' },
  wages: { label: 'Gaji per bulan (Rp)' },
  utilities: { label: 'Listrik dan air per bulan (Rp)' },
  internet: { label: 'Internet per bulan (Rp)' },
  other: { label: 'Biaya tetap lainnya per bulan (Rp)', hint: 'Misalnya, langganan aplikasi atau iuran rutin.' },
};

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
    if (!complete) { setError('Lengkapi setiap biaya dengan angka bulat nol atau lebih. Isi 0 jika biaya tidak ada.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const next = submitter instanceof HTMLButtonElement && submitter.value === 'next';
    if (!onSave({ ...plan, costs, rent: costs.rent, operating: fixedKeys.filter((key) => key !== 'rent').reduce((sum, key) => sum + costs[key], 0), step: Math.max(plan.step, next ? 5 : 4) })) {
      setError('Biaya belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Isianmu tetap ada di halaman ini.'); requestAnimationFrame(() => errorRef.current?.focus()); return;
    }
    setSaved(true); setError('');
    if (next) navigate(`/beranda/rencana/${plan.id}/modal`, { state: { notice: 'Biaya tersimpan. Lengkapi modal dan pinjamanmu.' } });
    if (submitter instanceof HTMLButtonElement && submitter.value === 'home') navigate('/beranda', { state: { notice: 'Biaya usaha tersimpan. Lanjutkan rencanamu kapan saja.' } });
  }
  function field(key: CostKey) {
    const info = fields[key];
    return <div className="fc-cost-field" key={key}><label htmlFor={`cost-${key}`}>{info.label}<input id={`cost-${key}`} type="number" inputMode="numeric" min="0" max={key === 'hpp' ? 1000000000 : 1000000000000} step="1" required value={values[key]} onChange={(event) => { setValues({ ...values, [key]: event.target.value }); setSaved(false); setError(''); }} placeholder="Isi 0 jika tidak ada" aria-describedby={info.hint ? `cost-${key}-hint` : undefined} />{info.hint && <span id={`cost-${key}-hint`}>{info.hint}</span>}<span>{costSource(costs, key)}</span></label>
      <button className="fh-field-reset" type="button" aria-label={'Kembalikan ke default ' + info.label}
        disabled={values[key] !== '' && defaults[key] !== undefined && Number(values[key]) === defaults[key]}
        onClick={() => {
          const value = defaults[key] ?? example[key];
          setDefaults({ ...defaults, [key]: value });
          setValues({ ...values, [key]: String(value) });
          setSaved(false);
        }}>Kembalikan ke default</button>
    </div>;
  }
  if (!plan.locationConfirmed || plan.salesNeedsReview || !isSalesAssumptions(plan.sales)) return <section className="fc-costs-step"><h1>Lengkapi perkiraan penjualan dulu</h1><p>Ringkasan biaya membutuhkan lokasi yang dikonfirmasi dan perkiraan penjualan yang tersimpan.</p><Link className="fh-primary" to={`/beranda/rencana/${plan.id}/penjualan`}>Ke perkiraan penjualan<Arrow /></Link></section>;
  return <section className="fc-costs-step">
    <Link className="fh-back" to={`/beranda/rencana/${plan.id}/penjualan`}><Arrow back />Kembali ke penjualan</Link>
    <p className="fh-step-label">Langkah 4 dari 6 · Biaya usaha</p><progress value={4} max={6} aria-label="Langkah 4 dari 6" />
    <div className="fh-heading"><h1>Apa saja biaya usahamu?</h1><p>Pisahkan kebutuhan sebelum buka dan pengeluaran rutin. Isi 0 jika biayanya tidak ada.</p></div>
    <p className="fc-context"><strong>{plan.name}</strong><span>{plan.location}</span></p>
    <form className="fc-workspace" onSubmit={submit}>
      <div className="fh-form fc-inputs">
        <div className="fc-help"><p>Belum punya rincian biaya?</p><button className="fh-secondary" type="button" onClick={help}>Isi contoh biaya</button><p>Hanya mengisi bagian kosong. Angka contoh bisa kamu ubah.</p></div>
        {helped && <p className="fc-help-status" role="status">{source === 'example' ? 'Contoh awal sudah diisi. Periksa dan sesuaikan dengan usahamu.' : 'Semua biaya sudah terisi. Kamu bisa mengubahnya langsung.'}</p>}
        {source === 'example' && <p className="fc-example">Menggunakan contoh awal, termasuk jika sudah kamu ubah. Angka ini ilustrasi, bukan harga pasar atau rekomendasi biaya.</p>}
        {!plan.costs && (plan.rent !== undefined || plan.operating !== undefined) && <p className="fc-legacy">Biaya draft sebelumnya tetap dipakai: sewa di Sewa tempat, dan total biaya lain di Biaya tetap lainnya. Jangan masukkan biaya yang sama dua kali saat merincinya.</p>}
        <fieldset className="fc-group"><legend>Investasi awal</legend><p>Pengeluaran sebelum usaha buka. Dicatat terpisah dari hasil operasional bulanan.</p>{investmentKeys.map(field)}</fieldset>
        <fieldset className="fc-group"><legend>Biaya per transaksi (HPP)</legend><p>Biaya langsung bertambah mengikuti jumlah transaksi.</p>{field('hpp')}</fieldset>
        <fieldset className="fc-group"><legend>Biaya tetap bulanan</legend><p>Pengeluaran rutin yang tetap dibayar saat usaha sepi.</p>{fixedKeys.map(field)}</fieldset>
      </div>
      <div className="fc-results">
        <section className="fc-summary" aria-labelledby="cost-summary-title"><h2 id="cost-summary-title">Gambaran biaya dan laba</h2>
          <div className="fc-investment"><h3>Kebutuhan investasi awal</h3><p>{investment === null ? 'Lengkapi tiga biaya awal.' : money(investment)}</p><span>Termasuk deposit sewa. Belum termasuk persediaan awal dan cadangan kas.</span></div>
          <p className="fc-sales-note">Penjualan tersimpan: {money(plan.sales.price)} per transaksi · {plan.sales.customersLow}–{plan.sales.customersHigh} pelanggan/hari · {plan.sales.days} hari/bulan. <Link to={`/beranda/rencana/${plan.id}/penjualan`}>Ubah penjualan</Link></p>
          <div className="fc-live" aria-live="polite" aria-atomic="true">{summary ? <>
            {(['low', 'high'] as const).map((key) => { const scenario = summary[key]; return <section className="fc-scenario" key={key} aria-label={key === 'low' ? 'Jika sepi' : 'Jika ramai'}><h3>{key === 'low' ? 'Jika sepi' : 'Jika ramai'}</h3><dl><div><dt>Omzet</dt><dd>{money(scenario.revenue)}</dd></div><div><dt>HPP bulanan</dt><dd>− {money(scenario.hpp)}</dd></div><div><dt>Biaya tetap</dt><dd>− {money(scenario.fixed)}</dd></div><div className="fc-profit"><dt>{scenario.profit < 0 ? 'Rugi operasional' : 'Laba operasional'}</dt><dd>{money(scenario.profit)}</dd></div></dl></section>; })}
          </> : <p className="fc-empty">Lengkapi semua biaya untuk melihat hasil operasional saat sepi dan ramai. Biaya kosong belum dianggap nol.</p>}</div>
          <p className="fc-formula">Laba operasional = omzet − HPP bulanan − biaya tetap.</p><p className="fc-caveat">Perhitungan sederhana per bulan, sebelum pajak, bunga pinjaman, dan penyusutan. Investasi awal tidak dikurangkan lagi di sini. Hasil ini belum menunjukkan saldo kas, balik modal, atau kelayakan usaha.</p>
        </section>
        <div className="fc-actions">
          {error && <p ref={errorRef} tabIndex={-1} className="fc-error" role="alert">{error}</p>}
          {saved && <p className="fc-saved" role="status">Biaya tersimpan di draft perangkat ini.</p>}
          <button className="fh-primary" type="submit" value="next">Simpan & lanjut ke modal<Arrow /></button>
          <button className="fh-secondary" type="submit" value="save">Simpan biaya usaha</button>
          <button className="fh-secondary" type="submit" value="home">Simpan & kembali ke Beranda</button>
          <p className="fh-caption">Perubahan tersimpan setelah menekan tombol simpan. Lanjutkan untuk mencatat modal sendiri dan pinjaman opsional.</p>
        </div>
      </div>
    </form>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
