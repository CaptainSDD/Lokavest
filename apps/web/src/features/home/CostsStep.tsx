import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CostsResult } from './CostsResult';
import { DockPublisher, type RingCardData } from './DockCards';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { isSalesAssumptions } from './sales';
import { costKeys, investmentKeys, fixedKeys, initialCostFields, categoryCostDefaults, costSource, isCostAssumptions, costSummary, type CostKey, type CostAssumptions } from './costs';
import { DraftButton, PlanStepper, StepActions } from './StepChrome';
// The layout, cards and buttons are the sales step's own, so the two steps cannot drift apart.
import './sales-step.css';
import './costs-step.css';
import { refuse } from './refuse';
import { FORM_TOAST_MS, Toast } from './Toast';
import './step-buttons.css';

const SAVED = ['Biaya tersimpan sebagai draf di perangkat ini.'];
const NONE: string[] = [];
import './know-card.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const fields: Record<CostKey, { label: string; hint?: string }> = {
  equipment: { label: 'Peralatan' },
  renovation: { label: 'Renovasi dan persiapan' },
  deposit: { label: 'Uang jaminan sewa' },
  hpp: { label: 'Biaya bahan per pembeli' },
  rent: { label: 'Sewa tempat per bulan' },
  wages: { label: 'Gaji karyawan' },
  utilities: { label: 'Listrik dan air' },
  internet: { label: 'Internet' },
  other: { label: 'Biaya rutin lainnya' },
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
  return source.startsWith('Manual') ? 'Sudah kamu ubah' : 'Angka sementara';
}

/** One topic per card: an icon header on a soft tray, the answers on a white sheet. */
function card(icon: keyof typeof ICONS, id: string, title: string, children: ReactNode) {
  return <section className={icon === 'help' ? 'fs-card is-help' : 'fs-card'} role="group" aria-labelledby={id}>
    <header><span className="fs-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[icon]} /></svg></span><h2 id={id}>{title}</h2></header>
    <div className="fs-card-body">{children}</div>
  </section>;
}

export default function CostsStep({ plan, onSave, resultDock }: { plan: Plan; onSave: (plan: Plan) => boolean; resultDock?: HTMLElement | null }) {
  const [values, setValues] = useState(() => initialCostFields(plan));
  const [defaults, setDefaults] = useState(plan.costs?.defaults ?? {});
  const example = categoryCostDefaults(plan.businessType, plan.category);
  const legacyExample = plan.costs?.source === 'example' && !plan.costs.defaults;
  const source = Object.keys(defaults).length > 0 || legacyExample ? 'example' : 'manual';
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const navigate = useNavigate();
  const costs = { ...Object.fromEntries(costKeys.map((key) => [key, Number(values[key])])), source, ...(legacyExample && Object.keys(defaults).length === 0 ? {} : { defaults }) } as CostAssumptions;
  const complete = costKeys.every((key) => values[key].trim() !== '') && isCostAssumptions(costs);
  const summary = complete && isSalesAssumptions(plan.sales) ? costSummary(costs, plan.sales) : null;
  // Blank boxes count as 0 here, so only the rows whose own boxes are filled are shown from it.
  const partial = isSalesAssumptions(plan.sales) ? costSummary(costs, plan.sales) : null;
  const known = (keys: readonly CostKey[]) => keys.every((key) => values[key].trim() !== '' && Number.isInteger(Number(values[key])) && Number(values[key]) >= 0);
  const investment = investmentKeys.every((key) => values[key].trim() !== '' && Number.isInteger(Number(values[key])) && Number(values[key]) >= 0 && Number(values[key]) <= 1_000_000_000_000)
    ? investmentKeys.reduce((sum, key) => sum + Number(values[key]), 0) : null;
  const [initial] = useState(() => JSON.stringify(initialCostFields(plan)));
  const unsaved = JSON.stringify(values) !== (plan.costs ? JSON.stringify(initialCostFields(plan)) : initial);
  function help() {
    const blank = costKeys.filter((key) => !values[key].trim());
    if (blank.length) { setValues((previous) => ({ ...previous, ...Object.fromEntries(blank.map((key) => [key, String(example[key])])) })); setDefaults((previous) => ({ ...previous, ...Object.fromEntries(blank.map((key) => [key, example[key]])) })); setSaved(false); }
    setError('');
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const next = submitter instanceof HTMLButtonElement && submitter.value === 'next';
    if (!complete) {
      const empty = costKeys.find((key) => values[key].trim() === '');
      const blank = costKeys.filter((key) => values[key].trim() === '').map((key) => `Belum mengisi ${fields[key].label.toLowerCase()}`);
      // Five empty boxes would fill the screen, so the rest are counted.
      setWarnings(blank.length > 4 ? [...blank.slice(0, 3), `dan ${blank.length - 3} biaya lainnya. Kalau tidak ada, isi 0`] : blank.length ? blank : ['Pakai angka bulat, paling kecil 0']);
      const form = event.currentTarget;
      refuse(form, form.querySelector<HTMLInputElement>(empty ? `#cost-${empty}` : 'input:invalid'), submitter);
      return;
    }
    if (!onSave({ ...plan, costs, rent: costs.rent, operating: fixedKeys.filter((key) => key !== 'rent').reduce((sum, key) => sum + costs[key], 0), step: Math.max(plan.step, next ? 5 : 4) })) {
      setError('Biaya belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Isianmu tetap ada di halaman ini.'); requestAnimationFrame(() => errorRef.current?.focus()); return;
    }
    setSaved(true); setError(''); setWarnings([]);
    if (next) navigate(`/beranda/rencana/${plan.id}/modal`, { state: { notice: 'Biaya tersimpan. Lengkapi modal dan pinjamanmu.' } });
  }
  function field(key: CostKey) {
    const info = fields[key];
    const tag = originTag(costSource(costs, key));
    const changed = defaults[key] !== undefined && values[key] !== String(defaults[key]);
    const amount = Number(values[key]);
    return <div className="fc-cost-field" key={key}>
      {/* The one-field card is already titled with this label, so it is only read aloud there. */}
      <label htmlFor={`cost-${key}`} className={key === 'hpp' ? 'visually-hidden' : undefined}>{info.label}</label>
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
  if (!plan.locationConfirmed || plan.salesNeedsReview || !isSalesAssumptions(plan.sales)) return <section className="fc-costs-step"><h1>Isi perkiraan penjualan dulu</h1><p>Untuk menghitung biaya, lokasi harus sudah dikonfirmasi dan perkiraan penjualan sudah tersimpan.</p><Link className="fh-primary" to={`/beranda/rencana/${plan.id}/penjualan`}>Ke perkiraan penjualan<Arrow /></Link></section>;
  const months = partial ? ([['Saat sepi', partial.low], ['Saat ramai', partial.high]] as const).map(([name, scenario]) => ({
    name, scenario, done: summary !== null, hpp: known(['hpp']) ? scenario.hpp : null, fixed: known(fixedKeys) ? scenario.fixed : null,
  })) : [];
  // Beside the map the same cards are drawn by the shared dock: this only says what is in them.
  const dockCards: RingCardData[] = months.map((m) => {
    const loss = m.done && m.scenario.profit < 0;
    return {
      title: m.name, badge: m.done ? loss ? 'Rugi' : 'Untung' : 'Menunggu', tone: m.done ? loss ? 'loss' : 'gain' : undefined,
      headline: m.done ? m.scenario.profit : 'Belum dihitung',
      ring: { label: loss ? 'Kurang' : 'Uang masuk', amount: loss ? -m.scenario.profit : m.scenario.revenue,
        parts: m.done ? [{ color: '#1B3769', value: m.scenario.hpp }, { color: '#E3A13B', value: m.scenario.fixed }, ...(loss ? [] : [{ color: '#1F8A70', value: m.scenario.profit }])] : [] },
      rows: [{ label: 'Uang masuk', value: m.scenario.revenue }, { label: 'Biaya bahan', color: '#1B3769', value: m.hpp }, { label: 'Biaya rutin', color: '#E3A13B', value: m.fixed }, ...(m.done && !loss ? [{ label: 'Untung', color: '#1F8A70', value: m.scenario.profit }] : [])],
    };
  });
  const publishCards = <DockPublisher data={resultDock ? { id: 'cost-summary-title', title: 'Hasil per bulan', note: 'Sebelum dipotong cicilan dan pajak', cards: dockCards,
    summary: { kind: 'cost', investment, formula: `${money(plan.sales.price)} × ${plan.sales.customersLow}–${plan.sales.customersHigh} pembeli × ${plan.sales.days} hari`, salesPath: `/beranda/rencana/${plan.id}/penjualan` } } : null} />;
  const result = <CostsResult months={months} investment={investment} salesPath={`/beranda/rencana/${plan.id}/penjualan`}
    formula={`${money(plan.sales.price)} × ${plan.sales.customersLow}–${plan.sales.customersHigh} pembeli × ${plan.sales.days} hari`} />;
  return <section className="fs-sales-step fc-costs-step">
    {publishCards}
    <PlanStepper plan={plan} current={4} />
    <div className="fh-heading"><h1>Kira-kira, berapa biaya usahamu?</h1></div>
    <form className="fs-workspace" data-unsaved={unsaved} noValidate onSubmit={submit}>
      <div className="fs-columns">
      <div className="fh-form fs-inputs">
        {card('help', 'costs-help-title', 'Belum tahu angkanya?', <>
          <div className="fs-option">
            <p><strong>Pakai angka sementara</strong></p>
            <button type="button" className="fs-pill" onClick={help}>Isi angka sementara</button>
          </div>
          {!plan.costs && (plan.rent !== undefined || plan.operating !== undefined) && <p className="fs-notice">Biaya dari draft lama tetap dipakai: sewa masuk ke Sewa tempat, dan jumlah biaya lain masuk ke Biaya rutin lainnya. Saat merincinya, jangan isi biaya yang sama dua kali.</p>}
        </>)}
        {card('store', 'costs-opening-title', 'Biaya set-up bisnis', investmentKeys.map(field))}
        {card('tag', 'costs-unit-title', 'Biaya bahan per pembeli', field('hpp'))}
        {card('calendar', 'costs-monthly-title', 'Dibayar rutin tiap bulan', <>
          {fixedKeys.map(field)}
        </>)}
      </div>
      {!resultDock && <div className="fs-result-column">{result}</div>}
      </div>
      <section className="fs-know" aria-labelledby="costs-know-title">
        <h2 id="costs-know-title">Hal yang perlu kamu tahu</h2>
        <ul>
          <li>Untung atau rugi dihitung dari uang masuk dikurangi biaya bahan dan biaya rutin.</li>
          <li>Belum dipotong pajak, bunga pinjaman, dan penurunan nilai peralatan.</li>
          <li>Modal awal sudah menghitung uang jaminan sewa. Stok bahan pertama dan uang cadangan belum dihitung, jadi siapkan uang tambahan.</li>
          <li>Hasil ini belum menunjukkan sisa uang tunai, kapan modal kembali, atau apakah usahamu layak.</li>
          <li>Perubahan baru tersimpan setelah kamu menekan tombol lanjut atau simpan draft.</li>
        </ul>
      </section>
      <Toast duration={FORM_TOAST_MS} messages={warnings} onClose={() => setWarnings([])} />
      <Toast duration={FORM_TOAST_MS} tone="success" messages={saved ? SAVED : NONE} onClose={() => setSaved(false)} />
      <StepActions status={<>{error && <p ref={errorRef} tabIndex={-1} className="fs-error fc-error" role="alert">{error}</p>}</>}>
        <button className="fh-primary" type="submit" value="next">Simpan & lanjut ke modal<Arrow /></button>
        <DraftButton />
      </StepActions>
    </form>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
