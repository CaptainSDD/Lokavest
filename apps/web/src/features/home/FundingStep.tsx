import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { isCostAssumptions, investmentKeys } from './costs';
import { isSalesAssumptions } from './sales';
import { fundingSummary, isFundingAssumptions, type FundingAssumptions } from './funding';
import { DraftButton, PlanStepper, StepActions } from './StepChrome';
// Layout, cards and buttons are shared with the sales step, so the steps cannot drift apart.
import { shortAmount } from './ShortfallCard';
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

export default function FundingStep({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => boolean }) {
  const previous = plan.funding;
  const [own, setOwn] = useState(String(previous?.ownCapital ?? ''));
  const [usesLoan, setUsesLoan] = useState(previous?.usesLoan ?? false);
  const [principal, setPrincipal] = useState(previous?.usesLoan ? String(previous.principal) : '');
  const [annualRate, setAnnualRate] = useState(previous?.usesLoan ? String(previous.annualRate) : '');
  const [months, setMonths] = useState(previous?.usesLoan ? String(previous.months) : '');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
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
  const reason = empty.length > 0 ? `Isi dulu: ${empty.map((field) => field.name.toLowerCase()).join(', ')}.`
    : !complete ? 'Periksa lagi angkanya. Ada isian yang di luar batas.'
      : short ? `Uang masih kurang ${shortAmount(-summary!.remainder)}. Tambah uang, pakai pinjaman, atau kurangi biaya.${saved ? '' : ' Draft tetap bisa disimpan.'}` : '';
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const next = submitter instanceof HTMLButtonElement && submitter.value === 'next';
    // Incomplete or short: stay here and go to the field that needs attention. A short plan can still be saved as a draft.
    if (next && blocked) { document.getElementById(empty[0]?.id ?? 'funding-own')?.focus(); return; }
    if (!complete) { setError('Isi modal. Kalau pakai pinjaman, isi juga jumlah, bunga, dan lama cicilannya dengan angka yang benar.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    if (!onSave({ ...plan, funding, step: Math.max(plan.step, next ? 6 : 5) })) { setError('Modal belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Isianmu tetap ada di halaman ini.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    setSaved(true); setError('');
    if (next) navigate(`/beranda/rencana/${plan.id}/tinjau`, { state: { notice: 'Modal tersimpan. Periksa lagi semua isian rencanamu.' } });
  }
  if (!plan.locationConfirmed || plan.salesNeedsReview || !isSalesAssumptions(plan.sales) || investment === null) return <section className="ff-funding-step"><h1>Isi biaya usaha dulu</h1><p>Simpan lokasi, penjualan, dan biaya supaya uangmu bisa dibandingkan dengan biaya sebelum buka.</p><Link className="fh-primary" to={`/beranda/rencana/${plan.id}/biaya`}>Ke biaya usaha<Arrow /></Link></section>;
  return <section className="fs-sales-step ff-funding-step">
    <PlanStepper plan={plan} current={5} />
    <div className="fh-heading"><h1>Uang untuk usahamu dari mana?</h1><p>Isi uang yang kamu siapkan, lalu lihat cukup atau tidak untuk membuka usaha.</p></div>
    <form className="fs-workspace" noValidate onSubmit={submit} onChange={() => { setSaved(false); setError(''); }}>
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
                  <div className="fs-field"><input id="funding-rate" type="number" inputMode="decimal" min="0" max="100" step="0.01" required value={annualRate} onChange={(event) => setAnnualRate(event.target.value)} placeholder="12" aria-describedby="funding-rate-hint" /><span aria-hidden="true">%</span></div>
                  <p className="fs-text" id="funding-rate-hint">0–100, paling banyak 2 angka di belakang koma. Tanpa bunga, isi 0.</p>
                </div>
                <div className="ff-field-group">
                  <label htmlFor="funding-months">Lama cicilan</label>
                  <div className="fs-field"><input id="funding-months" type="number" inputMode="numeric" min="1" max="360" step="1" required value={months} onChange={(event) => setMonths(event.target.value)} placeholder="24" aria-describedby="funding-months-hint" /><span aria-hidden="true">bulan</span></div>
                  <p className="fs-text" id="funding-months-hint">1–360 bulan.</p>
                </div>
              </div>
            </div>}
          </>)}
        </div>
        <div className="fs-result-column">
          <section className="fs-revenue" aria-labelledby="funding-summary-title">
            <h2 id="funding-summary-title">Ringkasan modal</h2>
            <div aria-live="polite" aria-atomic="true">{summary ? <>
              <div className={`ff-result${summary.remainder <= 0 ? ' is-bad' : ''}`}>
                <p><span>{summary.remainder < 0 ? 'Uang masih kurang' : 'Sisa uang'}</span><strong>{money(Math.abs(summary.remainder))}</strong></p>
                <p className="ff-result-note">{summary.remainder < 0 ? 'Belum cukup untuk biaya sebelum buka. Coba tambah uang atau kurangi biaya.' : summary.remainder === 0 ? 'Semua uang habis untuk membuka usaha. Belum ada sisa untuk menjalankannya.' : 'Bisa dipakai untuk menjalankan usaha, tetapi belum tentu cukup atau aman.'}</p>
              </div>
              <div className="fs-equation"><ul>
                <li>Uang disiapkan<strong>{money(summary.total)}</strong></li>
                <li>Biaya sebelum buka<strong>− {money(investment)}</strong></li>
                <li>Cicilan per bulan<strong>{money(summary.installment)}</strong></li>
                {funding.usesLoan && <>
                  <li>Total dibayar, {funding.months} bulan<strong>{money(summary.totalRepayment)}</strong></li>
                  <li>Di antaranya bunga<strong>{money(summary.interest)}</strong></li>
                </>}
              </ul></div>
            </> : <>
              {/* Same shape as the filled card, so the column does not look empty and nothing jumps when the numbers arrive. */}
              <div className="ff-result is-pending">
                <p><span>Sisa uang</span><strong>Belum dihitung</strong></p>
                <p className="ff-result-note">Isi modal, dan data pinjaman kalau dipakai. Kotak kosong belum dihitung 0.</p>
              </div>
              <div className="fs-equation"><ul>
                <li>Uang disiapkan<strong>Belum diisi</strong></li>
                <li>Biaya sebelum buka<strong>− {money(investment)}</strong></li>
                <li>Cicilan per bulan<strong>Belum diisi</strong></li>
              </ul></div>
            </>}</div>
            <div className="ff-from-costs">
              {plan.costs?.source === 'example' && <p>Biayamu berawal dari angka contoh.</p>}
              <Link to={`/beranda/rencana/${plan.id}/biaya`}>Ubah biaya usaha</Link>
            </div>
          </section>
        </div>
      </div>
      <section className="fs-know" aria-labelledby="funding-know-title">
        <h2 id="funding-know-title">Hal yang perlu kamu tahu</h2>
        <ul>
          {funding.usesLoan && <li>Cicilan dihitung sama besar tiap bulan. Bunga dihitung dari sisa pinjaman, bunga per bulan = bunga per tahun ÷ 12 dan dianggap tetap. Cicilan pertama dibayar satu bulan setelah pinjaman cair.</li>}
          {funding.usesLoan && <li>Angka cicilan dibulatkan. Angkanya bisa berbeda kalau pinjamanmu menghitung bunga dari jumlah pinjaman awal, bunganya berubah-ubah, atau ada biaya tambahan.</li>}
          <li>Belum termasuk stok awal, biaya administrasi pinjaman, asuransi, dan uang cadangan.</li>
        </ul>
      </section>
      <StepActions status={<>{reason && <p className={short ? 'sf-reason-bar' : 'sf-reason-bar is-info'} id="funding-short" role="status">{reason}</p>}{error && <p className="fs-error ff-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</p>}{saved && <div className="fs-saved-alert" role="status"><p><strong>Berhasil! Draft disimpan.</strong></p><Link to="/beranda/rencana">Lihat draft<Arrow /></Link></div>}</>}>
        <button className="fh-primary" type="submit" value="next" aria-disabled={blocked || undefined} aria-describedby={blocked ? 'funding-short' : undefined}>{blocked ? 'Lengkapi modal dulu' : <>Simpan & periksa rencana<Arrow /></>}</button>
        <DraftButton saved={saved} />
      </StepActions>
    </form>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
