import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { DockResult, RingCard, DockPublisher } from './DockCards';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { isCostAssumptions, investmentKeys } from './costs';
import { isSalesAssumptions } from './sales';
import { fundingSummary, isFundingAssumptions, type FundingAssumptions } from './funding';
import { DraftButton, PlanStepper, StepActions } from './StepChrome';
// Layout, cards and buttons are shared with the sales step, so the steps cannot drift apart.
import { shortAmount } from './ShortfallCard';
import { refuse } from './refuse';
import { FORM_TOAST_MS, Toast } from './Toast';
import './sales-step.css';
import './funding-step.css';
import './step-buttons.css';
import './know-card.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: Math.abs(value) > 0 && Math.abs(value) < 1 ? 4 : 0 }).format(value);

const ICONS = {
  wallet: 'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11M16 13.5h.01',
  bank: 'M3 9l9-5 9 5M5 9v9M10 9v9M14 9v9M19 9v9M3 21h18',
};

/** One topic per card: an icon header on a soft tray, the answers on a white sheet. */
function card(icon: keyof typeof ICONS, id: string, title: string, children: ReactNode) {
  return <section className="fs-card" role="group" aria-labelledby={id}>
    <header><span className="fs-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[icon]} /></svg></span><h2 id={id}>{title}</h2></header>
    <div className="fs-card-body">{children}</div>
  </section>;
}

/** Number inputs have no thousands separators, so the amount is read back to catch a missing or extra zero. */
function readBack(value: string) {
  const amount = Number(value);
  return value.trim() !== '' && Number.isFinite(amount) && amount >= 1000 ? <p className="fs-text">Terbaca <strong>{money(amount)}</strong></p> : null;
}

export default function FundingStep({ plan, onSave, resultDock }: { plan: Plan; onSave: (plan: Plan) => boolean; resultDock?: HTMLElement | null }) {
  const previous = plan.funding;
  const [own, setOwn] = useState(String(previous?.ownCapital ?? ''));
  const [usesLoan, setUsesLoan] = useState(previous?.usesLoan ?? false);
  const [principal, setPrincipal] = useState(previous?.usesLoan ? String(previous.principal) : '');
  const [annualRate, setAnnualRate] = useState(previous?.usesLoan ? String(previous.annualRate) : '');
  const [months, setMonths] = useState(previous?.usesLoan ? String(previous.months) : '');
  const [saved, setSaved] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const navigate = useNavigate();
  const funding: FundingAssumptions = usesLoan ? { ownCapital: Number(own), usesLoan: true, principal: Number(principal), annualRate: Number(annualRate), months: Number(months) } : { ownCapital: Number(own), usesLoan: false };
  const complete = own.trim() !== '' && (!usesLoan || [principal, annualRate, months].every((value) => value.trim() !== '')) && isFundingAssumptions(funding);
  const investment = isCostAssumptions(plan.costs) ? investmentKeys.reduce((sum, key) => sum + plan.costs![key], 0) : null;
  const summary = complete && investment !== null ? fundingSummary(funding, investment) : null;
  const short = summary !== null && summary.remainder < 0;
  const fields = [
    { id: 'funding-own', name: 'Modal', value: own },
    ...(usesLoan ? [{ id: 'funding-principal', name: 'Jumlah pinjaman', value: principal }, { id: 'funding-rate', name: 'Bunga per tahun', value: annualRate }, { id: 'funding-months', name: 'Lama cicilan', value: months }] : []),
  ];
  const empty = fields.filter((field) => field.value.trim() === '');
  const blocked = !complete || short;
  const shortText = short ? `Uang masih kurang ${shortAmount(-summary!.remainder)}. Tambah uang, pakai pinjaman, atau kurangi biaya.` : '';
  const unsaved = own !== String(previous?.ownCapital ?? '') || usesLoan !== (previous?.usesLoan ?? false)
    || principal !== (previous?.usesLoan ? String(previous.principal) : '') || annualRate !== (previous?.usesLoan ? String(previous.annualRate) : '') || months !== (previous?.usesLoan ? String(previous.months) : '');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const next = submitter instanceof HTMLButtonElement && submitter.value === 'next';
    // Incomplete (or short, when moving on): stay here, shake the main button and go to the field that needs attention.
    // A short plan can still be saved as a draft.
    if (!complete || (next && short)) {
      setWarnings(empty.length ? empty.map((field) => `Belum mengisi ${field.name.toLowerCase()}`) : !complete ? ['Ada isian yang di luar batas'] : [shortText]);
      refuse(event.currentTarget, document.getElementById(empty[0]?.id ?? 'funding-own'), submitter);
      return;
    }
    if (!onSave({ ...plan, funding, step: Math.max(plan.step, next ? 6 : 5) })) { setError('Modal belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Isianmu tetap ada di halaman ini.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    setSaved(true); setDone(['Draft disimpan.']); setError(''); setWarnings([]);
    if (next) navigate(`/beranda/rencana/${plan.id}/tinjau`, { state: { notice: 'Modal tersimpan. Periksa rencanamu sekali lagi.' } });
  }
  if (!plan.locationConfirmed || plan.salesNeedsReview || !isSalesAssumptions(plan.sales) || investment === null) return <section className="ff-funding-step"><h1>Isi biaya usaha dulu</h1><p>Simpan lokasi, penjualan, dan biaya supaya uangmu bisa dibandingkan dengan biaya sebelum buka.</p><Link className="fh-primary" to={`/beranda/rencana/${plan.id}/biaya`}>Ke biaya usaha<Arrow /></Link></section>;
  const loan = funding.usesLoan ? Number(principal) || 0 : 0;
  const short_ = summary !== null && summary.remainder < 0;
  const sumCards = [
    { title: 'Sumber uang', badge: funding.usesLoan ? 'Pakai pinjaman' : 'Tanpa pinjaman', headline: summary ? summary.total : 'Belum dihitung',
      ring: { label: 'Disiapkan', amount: summary?.total ?? 0, parts: summary ? [{ color: '#1B3769', value: funding.ownCapital }, { color: '#E3A13B', value: loan }] : [] },
      rows: [{ label: 'Modal', color: '#1B3769', value: own.trim() === '' ? null : funding.ownCapital }, ...(usesLoan ? [{ label: 'Pinjaman', color: '#E3A13B', value: principal.trim() === '' ? null : loan }] : [])] },
    { title: short_ ? 'Uang masih kurang' : 'Sisa uang', badge: summary ? short_ ? 'Kurang' : summary.remainder === 0 ? 'Pas' : 'Cukup' : 'Menunggu',
      tone: summary ? short_ ? 'loss' as const : summary.remainder > 0 ? 'gain' as const : undefined : undefined,
      headline: summary ? Math.abs(summary.remainder) : 'Belum dihitung',
      ring: { label: short_ ? 'Kurang' : 'Biaya buka', amount: summary ? short_ ? -summary.remainder : investment : investment,
        parts: summary ? short_ ? [{ color: '#1B3769', value: summary.total }, { color: '#D65C41', value: -summary.remainder }] : [{ color: '#1B3769', value: investment }, { color: '#1F8A70', value: summary.remainder }] : [] },
      rows: [{ label: 'Biaya sebelum buka', color: '#1B3769', value: investment }, ...(summary && !short_ ? [{ label: 'Sisa uang', color: '#1F8A70', value: summary.remainder }] : [])] },
  ];
  const publishCards = <DockPublisher data={resultDock ? { id: 'funding-summary-title', title: 'Ringkasan modal', note: 'Dari mana uangnya, dan dipakai untuk apa', cards: sumCards,
    summary: { kind: 'loan', usesLoan, ready: summary !== null && funding.usesLoan, months: funding.usesLoan ? funding.months : 0, installment: summary?.installment ?? 0,
      principal: funding.usesLoan ? funding.principal : 0, interest: summary?.interest ?? 0, total: summary?.totalRepayment ?? 0, costsExample: plan.costs?.source === 'example' } } : null} />;
  const result = <DockResult id="funding-summary-title" title="Ringkasan modal" note="Dari mana uangnya, dan dipakai untuk apa"
    cards={<>
      <RingCard title="Sumber uang" badge={funding.usesLoan ? 'Pakai pinjaman' : 'Tanpa pinjaman'} headline={summary ? money(summary.total) : 'Belum dihitung'}
        ring={{ label: 'Disiapkan', amount: summary?.total ?? 0, parts: summary ? [{ color: '#1B3769', value: funding.ownCapital }, { color: '#E3A13B', value: loan }] : [] }}
        rows={[{ label: 'Modal', color: '#1B3769', value: own.trim() === '' ? null : funding.ownCapital }, ...(usesLoan ? [{ label: 'Pinjaman', color: '#E3A13B', value: principal.trim() === '' ? null : loan }] : [])]} />
      <RingCard title={short_ ? 'Uang masih kurang' : 'Sisa uang'} badge={summary ? short_ ? 'Kurang' : summary.remainder === 0 ? 'Pas' : 'Cukup' : 'Menunggu'}
        tone={summary ? short_ ? 'loss' : summary.remainder > 0 ? 'gain' : undefined : undefined}
        headline={summary ? money(Math.abs(summary.remainder)) : 'Belum dihitung'}
        ring={{ label: short_ ? 'Kurang' : 'Biaya buka', amount: summary ? short_ ? -summary.remainder : investment : investment,
          parts: summary ? short_ ? [{ color: '#1B3769', value: summary.total }, { color: '#D65C41', value: -summary.remainder }] : [{ color: '#1B3769', value: investment }, { color: '#1F8A70', value: summary.remainder }] : [] }}
        rows={[{ label: 'Biaya sebelum buka', color: '#1B3769', value: investment }, ...(summary && !short_ ? [{ label: 'Sisa uang', color: '#1F8A70', value: summary.remainder }] : [])]} />
    </>}>
    {!usesLoan ? <p className="dc-loan-none"><strong>Tanpa cicilan</strong>Kamu tidak memakai pinjaman.</p>
      : !summary || !funding.usesLoan ? <p className="dc-loan-none"><strong>Cicilan belum dihitung</strong>Lengkapi data pinjaman.</p>
        : <div className="dc-loan">
          <p className="dc-loan-head"><span>Cicilan per bulan</span><strong>{money(summary.installment)}</strong></p>
          <dl>
            <div><dt>Pinjaman</dt><dd>{money(funding.principal)}</dd></div>
            <div><dt>Bunga</dt><dd>{money(summary.interest)}</dd></div>
            <div><dt>Total dikembalikan</dt><dd>{money(summary.totalRepayment)}</dd></div>
          </dl>
          <p className="dc-quiet">Bunga dihitung dari sisa pinjaman.</p>
        </div>}
    {plan.costs?.source === 'example' && <p className="dc-quiet">Biayamu berawal dari angka sementara.</p>}
  </DockResult>;
  return <section className="fs-sales-step ff-funding-step">
    {publishCards}
    <PlanStepper plan={plan} current={5} />
    <div className="fh-heading"><h1>Uang untuk usahamu dari mana?</h1></div>
    <form className="fs-workspace" data-unsaved={unsaved} noValidate onSubmit={submit} onChange={() => { setSaved(false); setError(''); }}>
      <div className="fs-columns">
        <div className="fh-form fs-inputs">
          {card('wallet', 'funding-own-title', 'Modal', <>
            <div className="ff-field-group">
              <div className="fs-field"><span aria-hidden="true">Rp</span><input id="funding-own" aria-labelledby="funding-own-title" type="number" inputMode="numeric" min="0" max="1000000000000" step="1" required value={own} onChange={(event) => setOwn(event.target.value)} placeholder="15000000" /></div>
              {readBack(own)}
            </div>
          </>)}
          {card('bank', 'funding-loan-title', 'Pinjaman', <>
            <label className="ff-loan-choice" htmlFor="funding-loan">
              <input id="funding-loan" type="checkbox" checked={usesLoan} onChange={(event) => setUsesLoan(event.target.checked)} aria-controls="funding-loan-fields" aria-expanded={usesLoan} />
              <span>Saya pakai pinjaman</span>
            </label>
            {usesLoan && <div className="ff-loan-fields" id="funding-loan-fields">
              <div className="ff-field-group">
                <label htmlFor="funding-principal">Jumlah pinjaman</label>
                <div className="fs-field"><span aria-hidden="true">Rp</span><input id="funding-principal" type="number" inputMode="numeric" min="1" max="1000000000000" step="1" required value={principal} onChange={(event) => setPrincipal(event.target.value)} placeholder="10000000" /></div>
                {readBack(principal)}
              </div>
              <div className="ff-pair">
                <div className="ff-field-group">
                  <label htmlFor="funding-rate">Bunga per tahun</label>
                  <div className="fs-field"><input id="funding-rate" type="number" inputMode="decimal" min="0" max="100" step="0.01" required value={annualRate} onChange={(event) => setAnnualRate(event.target.value)} placeholder="12" /><span aria-hidden="true">%</span></div>
                </div>
                <div className="ff-field-group">
                  <label htmlFor="funding-months">Lama cicilan</label>
                  <div className="fs-field"><input id="funding-months" type="number" inputMode="numeric" min="1" max="360" step="1" required value={months} onChange={(event) => setMonths(event.target.value)} placeholder="24" /><span aria-hidden="true">bulan</span></div>
                </div>
              </div>
            </div>}
          </>)}
        </div>
        {!resultDock && <div className="fs-result-column">{result}</div>}
      </div>
      <section className="fs-know" aria-labelledby="funding-know-title">
        <h2 id="funding-know-title">Hal yang perlu kamu tahu</h2>
        <ul>
          {funding.usesLoan && <li>Cicilanmu sama besar setiap bulan. Bayaran pertama jatuh sebulan setelah uang pinjaman cair.</li>}
          {funding.usesLoan && <li>Bunga dihitung dari sisa utang. Makin banyak yang sudah kamu bayar, bunganya makin kecil.</li>}
          <li>{funding.usesLoan ? 'Belum dihitung: stok bahan pertama, biaya admin pinjaman, asuransi, dan uang cadangan.' : 'Belum dihitung: stok bahan pertama, asuransi, dan uang cadangan.'} Siapkan uang tambahan.</li>
        </ul>
      </section>
      <Toast duration={FORM_TOAST_MS} messages={warnings} onClose={() => setWarnings([])} />
      <Toast duration={FORM_TOAST_MS} tone="success" messages={done} onClose={() => setDone([])} action={<Link to="/beranda/rencana">Lihat draft<Arrow /></Link>} />
      <StepActions status={<>{short && <p className="sf-reason-bar" id="funding-short" role="status">{shortText}{saved ? '' : ' Draft tetap bisa disimpan.'}</p>}{error && <p className="fs-error ff-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</p>}</>}>
        <button className="fh-primary" type="submit" value="next" aria-disabled={blocked || undefined} aria-describedby={short ? 'funding-short' : undefined}>{blocked ? 'Lengkapi modal dulu' : <>Simpan & periksa rencana<Arrow /></>}</button>
        <DraftButton saved={saved} />
      </StepActions>
    </form>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
