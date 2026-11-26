import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { isCostAssumptions, investmentKeys } from './costs';
import { isSalesAssumptions } from './sales';
import { fundingSummary, isFundingAssumptions, type FundingAssumptions } from './funding';
import './funding-step.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: Math.abs(value) > 0 && Math.abs(value) < 1 ? 4 : 0 }).format(value);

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
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!complete) { setError('Lengkapi modal dan, jika digunakan, rincian pinjaman dengan angka yang valid.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const next = submitter instanceof HTMLButtonElement && submitter.value === 'next';
    if (!onSave({ ...plan, funding, step: Math.max(plan.step, next ? 6 : 5) })) { setError('Pendanaan belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Isianmu tetap ada di halaman ini.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    setSaved(true); setError('');
    if (next) navigate(`/beranda/rencana/${plan.id}/tinjau`, { state: { notice: 'Pendanaan tersimpan. Periksa seluruh asumsi rencanamu.' } });
    if (submitter instanceof HTMLButtonElement && submitter.value === 'home') navigate('/beranda', { state: { notice: 'Modal dan pinjaman tersimpan. Lanjutkan rencanamu kapan saja.' } });
  }
  if (!plan.locationConfirmed || !isSalesAssumptions(plan.sales) || investment === null) return <section className="ff-funding-step"><h1>Lengkapi biaya usaha dulu</h1><p>Simpan lokasi, penjualan, dan biaya agar kebutuhan investasi awal bisa dibandingkan dengan danamu.</p><Link className="fh-primary" to={`/beranda/rencana/${plan.id}/biaya`}>Ke biaya usaha<Arrow /></Link></section>;
  return <section className="ff-funding-step">
    <Link className="fh-back" to={`/beranda/rencana/${plan.id}/biaya`}><Arrow back />Kembali ke biaya</Link>
    <p className="fh-step-label">Langkah 5 dari 6 · Modal dan pinjaman</p><progress value={5} max={6} aria-label="Langkah 5 dari 6" />
    <div className="fh-heading"><h1>Dari mana modal usahamu?</h1><p>Catat dana yang tersedia, lalu lihat sisanya setelah kebutuhan investasi awal.</p></div>
    <p className="ff-context"><strong>{plan.name}</strong><span>{plan.location}</span></p>
    <form className="ff-workspace" onSubmit={submit} onChange={() => { setSaved(false); setError(''); }}>
      <div className="fh-form ff-inputs">
        <label htmlFor="funding-own">Modal sendiri (Rp)<input id="funding-own" type="number" inputMode="numeric" min="0" max="1000000000000" step="1" required value={own} onChange={(event) => setOwn(event.target.value)} placeholder="Misalnya, 15000000" aria-describedby="funding-own-hint" /><span id="funding-own-hint">Dana milikmu yang dialokasikan untuk usaha. Isi 0 jika seluruh dana berasal dari pinjaman.</span></label>
        <label className="ff-loan-choice" htmlFor="funding-loan"><input id="funding-loan" type="checkbox" checked={usesLoan} onChange={(event) => setUsesLoan(event.target.checked)} aria-controls="funding-loan-fields" aria-expanded={usesLoan} /><span>Gunakan pinjaman</span></label>
        <p className="ff-choice-hint">Opsional. Jika tidak dipilih, perhitungan hanya memakai modal sendiri.</p>
        {usesLoan && <fieldset className="ff-loan-fields" id="funding-loan-fields"><legend>Rincian pinjaman</legend>
          <label htmlFor="funding-principal">Jumlah pinjaman (Rp)<input id="funding-principal" type="number" inputMode="numeric" min="1" max="1000000000000" step="1" required value={principal} onChange={(event) => setPrincipal(event.target.value)} placeholder="Misalnya, 10000000" /></label>
          <label htmlFor="funding-rate">Bunga per tahun (%)<input id="funding-rate" type="number" inputMode="decimal" min="0" max="100" step="0.01" required value={annualRate} onChange={(event) => setAnnualRate(event.target.value)} placeholder="Misalnya, 12" /><span>0–100%, maksimal dua angka desimal. Isi 0 untuk pinjaman tanpa bunga.</span></label>
          <label htmlFor="funding-months">Tenor (bulan)<input id="funding-months" type="number" inputMode="numeric" min="1" max="360" step="1" required value={months} onChange={(event) => setMonths(event.target.value)} placeholder="Misalnya, 24" /><span>Lama pelunasan, 1–360 bulan.</span></label>
          <p className="ff-method">Asumsi anuitas: cicilan bulanan tetap, dengan bunga dihitung dari sisa pokok. Bunga bulanan = bunga tahunan ÷ 12. Bunga diasumsikan tetap sepanjang tenor, cicilan pertama satu bulan setelah pencairan.</p>
        </fieldset>}
      </div>
      <div className="ff-results">
        <section className="ff-summary" aria-labelledby="funding-summary-title"><h2 id="funding-summary-title">Gambaran pendanaan</h2>
          <p className="ff-investment">Investasi awal tersimpan: <strong>{money(investment)}</strong><Link to={`/beranda/rencana/${plan.id}/biaya`}>Ubah biaya usaha</Link></p>
          {plan.costs?.source === 'example' && <p className="ff-example">Biaya tersimpan menggunakan contoh awal yang bisa kamu sesuaikan.</p>}
          <div className="ff-live" aria-live="polite" aria-atomic="true">{summary ? <>
            <dl className="ff-breakdown"><div><dt>Modal sendiri</dt><dd>{money(funding.ownCapital)}</dd></div><div><dt>Pinjaman</dt><dd>{money(funding.usesLoan ? funding.principal : 0)}</dd></div><div className="ff-total"><dt>Total dana</dt><dd>{money(summary.total)}</dd></div><div><dt>Investasi awal</dt><dd>− {money(investment)}</dd></div><div className="ff-total"><dt>{summary.remainder < 0 ? 'Kekurangan untuk investasi awal' : 'Dana tersisa setelah investasi'}</dt><dd>{money(Math.abs(summary.remainder))}</dd></div></dl>
            <p className="ff-balance-note">{summary.remainder < 0 ? 'Dana belum menutup investasi awal yang dicatat. Ubah rencana pendanaan atau biaya untuk melihat perbedaannya.' : summary.remainder === 0 ? 'Seluruh dana terpakai untuk investasi awal. Belum ada sisa untuk operasional.' : 'Sisa dana ini dapat dialokasikan untuk operasional. Angka ini belum menentukan kecukupan atau keamanan modal.'}</p>
            <section className="ff-repayment"><h3>{funding.usesLoan ? 'Perkiraan pembayaran pinjaman' : 'Tanpa pinjaman'}</h3><dl className="ff-breakdown"><div><dt>Cicilan per bulan</dt><dd>{money(summary.installment)}</dd></div>{funding.usesLoan && <><div><dt>Total pembayaran {funding.months} bulan</dt><dd>{money(summary.totalRepayment)}</dd></div><div><dt>Perkiraan total bunga</dt><dd>{money(summary.interest)}</dd></div></>}</dl></section>
          </> : <p className="ff-empty">Lengkapi modal sendiri dan rincian pinjaman jika digunakan. Isian kosong belum dianggap nol.</p>}</div>
          <p className="ff-caveat">Belum memasukkan persediaan awal, biaya administrasi pinjaman, asuransi, dan cadangan kas. Cicilan dibulatkan untuk tampilan; penawaran dengan bunga flat, bunga berubah, atau biaya tambahan akan berbeda. Ini perhitungan dari isianmu, bukan persetujuan pinjaman atau rekomendasi modal aman.</p>
        </section>
        <div className="ff-actions">{error && <p className="ff-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</p>}{saved && <p className="ff-saved" role="status">Modal dan pinjaman tersimpan di draft perangkat ini.</p>}
          <button className="fh-primary" type="submit" value="next">Simpan & tinjau asumsi<Arrow /></button><button className="fh-secondary" type="submit" value="save">Simpan pendanaan</button><button className="fh-secondary" type="submit" value="home">Simpan & kembali ke Beranda</button>
          <p className="fh-caption">Perubahan tersimpan setelah menekan tombol simpan. Tinjau seluruh asumsi sebelum tahap simulasi.</p>
        </div>
      </div>
    </form>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
