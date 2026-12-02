import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { CATEGORY_TEMPLATES, DEMAND_MODEL, estimateCustomers } from '@framing/scoring';
import { isSalesAssumptions, monthlyRevenue, type SalesAssumptions } from './sales';
import { DraftButton, PlanStepper, StepActions } from './StepChrome';
import { refuse } from './refuse';

import { FORM_TOAST_MS, Toast } from './Toast';
import './step-buttons.css';

const SAVED = ['Perkiraan tersimpan sebagai draf di perangkat ini.'];
const NONE: string[] = [];
import './know-card.css';
import './sales-step.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const number = (value: number) => new Intl.NumberFormat('id-ID').format(value);

const ICONS = {
  wallet: 'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11M16 13.5h.01',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6.5 6.5 0 0 1 3.5 6',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
};

/** One question per card: an icon header on a soft tray, the answer on a white sheet. */
function card(icon: keyof typeof ICONS, title: ReactNode, children: ReactNode, labelledBy?: string) {
  return <section className="fs-card" role={labelledBy ? 'group' : undefined} aria-labelledby={labelledBy}>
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
  const [days, setDays] = useState(String(plan.sales?.days ?? ''));
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const template = plan.businessType ? CATEGORY_TEMPLATES[plan.businessType] : undefined;
  // Customers per day always come from the location analysis; the user only fills in price and days.
  const estimate = plan.businessType && plan.signal ? estimateCustomers(plan.businessType, plan.signal) : undefined;
  const low = estimate ? String(estimate.low) : '';
  const high = estimate ? String(estimate.high) : '';
  const navigate = useNavigate();
  const errorRef = useRef<HTMLParagraphElement>(null);
  const assumptions: SalesAssumptions = { price: Number(price), customersLow: Number(low), customersHigh: Number(high), days: Number(days), source: 'lokasi', ...(estimate ? { rampMonths: estimate.rampMonths } : {}) };
  const complete = estimate !== undefined && [price, days].every((value) => value.trim() !== '') && isSalesAssumptions(assumptions);
  // Each side of the card fills in as soon as its own three numbers are there.
  const filled = (value: string, min: number, max: number) => value.trim() !== '' && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max;
  const monthly = (customers: string) => filled(price, 1, 1_000_000_000) && filled(days, 1, 31) && filled(customers, 0, 100_000) ? Number(price) * Number(customers) * Number(days) : null;
  const revenue = complete ? monthlyRevenue(assumptions) : { low: monthly(low), high: monthly(high) };
  /** One line per thing to fix, naming the question it belongs to. */
  function problems() {
    const list: string[] = [];
    if (!estimate) list.push('Jumlah pembeli belum bisa dihitung. Ulangi analisis lokasi dulu');
    if (!price.trim()) list.push('Belum mengisi rata-rata nilai pembelian');
    else if (!filled(price, 1, 1_000_000_000)) list.push('Rata-rata nilai pembelian harus angka bulat lebih dari 0');
    if (!days.trim()) list.push('Belum mengisi hari buka dalam sebulan');
    else if (!filled(days, 1, 31)) list.push('Hari buka harus 1 sampai 31');
    return list.length ? list : ['Ada isian yang belum benar'];
  }
  const stored = [plan.sales?.price, plan.salesNeedsReview ? undefined : plan.sales?.customersLow, plan.salesNeedsReview ? undefined : plan.sales?.customersHigh, plan.sales?.days];
  const unsaved = [price, low, high, days].some((value, index) => value !== String(stored[index] ?? ''));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const next = submitter instanceof HTMLButtonElement && submitter.value === 'next';
    if (!complete) {
      setWarnings(problems());
      const form = event.currentTarget;
      const empty = Array.from(form.querySelectorAll<HTMLInputElement>('input[required]')).find((input) => input.value === '');
      refuse(form, empty ?? form.querySelector<HTMLInputElement>('input:invalid'), submitter);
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
    {plan.salesNeedsReview && estimate && <p className="fs-alert" role="status">Lokasi usaha berubah, jadi jumlah pembeli dihitung ulang untuk titik yang baru.</p>}
    <form className="fs-workspace" data-unsaved={unsaved} noValidate onSubmit={submit} onChange={() => { setSaved(false); setError(''); }}>
      <div className="fs-columns">
      <div className="fh-form fs-inputs">
        {card('wallet', <label htmlFor="sales-price">Berapa rata-rata nilai pembelian?</label>, <>
          {unit(<input id="sales-price" type="number" inputMode="numeric" min="1" max="1000000000" step="1" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="20000" aria-describedby={Number(price) > 0 ? 'sales-price-hint' : undefined} />, 'Rp')}
          {Number(price) > 0 && <p className="fs-text" id="sales-price-hint">Terbaca <strong>{money(Number(price))}</strong></p>}
        </>)}
        {card('calendar', <label htmlFor="sales-days">Buka berapa hari dalam sebulan?</label>, <>
          {unit(<input id="sales-days" type="number" inputMode="numeric" min="1" max="31" step="1" required value={days} onChange={(e) => setDays(e.target.value)} placeholder="26" />, undefined, 'hari')}
        </>)}
        {card('people', 'Pembeli dalam sehari', estimate && plan.signal ? <>
          <dl className="fs-customer-fields">
            <div><dt>Saat sepi</dt><dd className="fs-readout">{number(estimate.low)}<span>orang</span></dd></div>
            <div><dt>Saat ramai</dt><dd className="fs-readout">{number(estimate.high)}<span>orang</span></dd></div>
          </dl>
          <p className="fs-notice">Dihitung otomatis dari analisis lokasimu.</p>
          <details className="fs-how"><summary>Cara menghitungnya</summary><p>Skor peminat di lokasimu {Math.round(plan.signal.demandFit)}. Sebagian pembeli pergi ke pesaing, jadi bagianmu tinggal {Math.round(estimate.share * 100)}%. Penjualan butuh {estimate.rampMonths} bulan untuk mencapai angka normal. Angkanya diberi jarak ±{Math.round(estimate.halfWidth * 100)}% karena nilai kelengkapan data lokasinya {Math.round(plan.signal.confidence)} dari 100. Cara hitungnya: paling banyak {template?.capacityPerDay} pembeli per hari × skor peminat × bagianmu (angka pengaruh pesaing {DEMAND_MODEL.competitionK}).</p></details>
        </> : <>
          <p className="fs-notice">Jumlah pembeli dihitung dari analisis lokasi, tapi datanya belum ada untuk rencana ini.</p>
          <Link className="fs-pill" to={`/beranda/rencana/${plan.id}/lokasi`}>Ulangi analisis lokasi</Link>
        </>)}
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
      <Toast duration={FORM_TOAST_MS} messages={warnings} onClose={() => setWarnings([])} />
      <Toast duration={FORM_TOAST_MS} tone="success" messages={saved ? SAVED : NONE} onClose={() => setSaved(false)} />
      <StepActions status={<>{error && <p className="fs-error" role="alert" tabIndex={-1} ref={errorRef}>{error}</p>}</>}>
        <button className="fh-primary" type="submit" value="next">Simpan & lanjut ke biaya<Arrow /></button>
        <DraftButton />
      </StepActions>
    </form>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
