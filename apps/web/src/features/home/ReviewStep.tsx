import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { costSummary, isCostAssumptions, fixedKeys, investmentKeys, costSource } from './costs';
import { isSalesAssumptions, salesSource } from './sales';
import { fundingSummary, isFundingAssumptions } from './funding';
import { isReviewCurrent, missingAssumptions, reviewSnapshot } from './review';
import { PlanStepper, StepActions } from './StepChrome';
import { ShortfallCard, shortAmount } from './ShortfallCard';
import './review-step.css';
import './step-buttons.css';
import './know-card.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: Math.abs(value) > 0 && Math.abs(value) < 1 ? 4 : 0 }).format(value);
const costLabels = { equipment: 'Peralatan', renovation: 'Renovasi dan persiapan', deposit: 'Uang jaminan sewa', rent: 'Sewa tempat', wages: 'Gaji karyawan', utilities: 'Listrik dan air', internet: 'Internet', other: 'Lainnya' };

type Row = { label: string; value: ReactNode; source?: string; block?: boolean };
type Bar = { label: string; value: number; tone: 'in' | 'out' };
type GroupLink = { route: string; text: string; label: string };

/** Shorter wording for this page only; the stored source labels (also used elsewhere) stay as they are. */
function sourceTag(source = 'Manual') {
  if (source === 'Manual') return null;
  if (source.startsWith('Manual')) return 'Sudah diubah';
  return source === 'Dari analisis lokasi' ? source : 'Contoh';
}
const share = (value: number, scale: number) => ({ '--fr-share': `${scale > 0 ? Math.min(100, value / scale * 100) : 0}%` }) as CSSProperties;

export default function ReviewStep({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => boolean }) {
  const current = isReviewCurrent(plan);
  const [acknowledged, setAcknowledged] = useState(current);
  const [error, setError] = useState('');
  const [ackError, setAckError] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const ackRef = useRef<HTMLInputElement>(null);
  const missingRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const missing = missingAssumptions(plan);
  const blocked = missing.length > 0 || !acknowledged;
  // Sales flagged for review (the location moved) are not current, so nothing downstream may compute from them.
  const sales = isSalesAssumptions(plan.sales) && !plan.salesNeedsReview ? plan.sales : null;
  const costs = isCostAssumptions(plan.costs) ? plan.costs : null;
  const funding = isFundingAssumptions(plan.funding) ? plan.funding : null;
  const result = costs && sales ? costSummary(costs, sales) : null;
  const funds = result && funding ? fundingSummary(funding, result.investment) : null;
  const base = `/beranda/rencana/${plan.id}`;
  const shortfall = funds && funds.remainder < 0 ? -funds.remainder : 0;
  /** The button sits in a sticky bar and can be pressed far from what blocks it, so take the user to the cause. */
  function reveal(target: HTMLElement | null | undefined) {
    if (!target) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    target.focus({ preventScroll: true });
  }
  function save() {
    setError('');
    if (shortfall) { reveal(document.querySelector<HTMLElement>('#review-shortfall a')); return; }
    if (missing.length) { reveal(missingRef.current?.querySelector('a')); return; }
    if (!acknowledged) { setAckError(true); requestAnimationFrame(() => reveal(ackRef.current)); return; }
    if (!onSave({ ...plan, step: 6, review: { snapshot: reviewSnapshot(plan), reviewedAt: new Date().toISOString() } })) { setError('Tinjauan belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Pilihanmu tetap ada di halaman ini.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    setError('');
    navigate(`${base}/simulasi`);
  }
  /** One card per topic: a title row with its edit links, then label and value rows. Cards are never nested. */
  function group(title: string, links: GroupLink[], children: ReactNode, badge?: string) {
    return <section className="fr-group"><div className={`fr-group-title${links.length > 1 ? ' has-many' : ''}`}><h2>{title}</h2>{badge && <span className="fr-badge">{badge}</span>}
      <span className="fr-group-links">{links.map((link) => <Link key={link.route} to={`${base}/${link.route}`} aria-label={link.label}>{link.text}</Link>)}</span></div>{children}</section>;
  }
  /** Label-and-value rows. A section-wide "example" badge already covers the rows, so only other origins get their own tag. */
  function rows(items: Row[], covered = false) {
    return <dl className="fr-rows">{items.map((item) => { const tag = sourceTag(item.source); return <div key={item.label} className={item.block ? 'is-block' : undefined}>
      <dt>{item.label}{tag && !(covered && tag === 'Contoh') && <span className="fr-source">{tag}</span>}</dt>
      <dd>{item.value}</dd>
    </div>; })}</dl>;
  }
  /** What money is ready against what opening costs, as receipt lines, then what is left and how long it lasts. */
  function wallet(money_: NonNullable<typeof funds>, quietNet: number) {
    const short = money_.remainder < 0;
    // A positive balance that a quiet month eats into is not good news; the dot goes neutral, not green.
    const draining = money_.remainder > 0 && quietNet < 0;
    const runway = draining ? Math.floor(money_.remainder / -quietNet) : null;
    return <section className={`fr-wallet${money_.remainder <= 0 ? ' is-bad' : draining ? ' is-warn' : ''}`}>
      <h3>Ringkasan modal</h3>
      <dl className="fr-wallet-flow">
        <div><dt>Uang disiapkan</dt><dd>{money(money_.total)}</dd></div>
        <div><dt>Biaya sebelum buka</dt><dd>{money(money_.investment)}</dd></div>
      </dl>
      <p className="fr-wallet-result"><span>{short ? 'Uang masih kurang' : 'Sisa uang'}</span><strong>{money(Math.abs(money_.remainder))}</strong></p>
      {runway !== null && <p className="fr-wallet-runway">{runway < 1 ? 'Jika sepi terus, sisa uang ini habis dalam kurang dari sebulan.' : `Jika sepi terus, sisa uang ini cukup sekitar ${runway} bulan.`}</p>}
      <p className="fr-wallet-foot"><span>{money_.total <= 0 ? 'Belum ada uang disiapkan' : short ? `Uangmu baru cukup untuk ${Math.floor(money_.total / money_.investment * 100)}% biaya buka` : `${Math.floor(money_.investment / money_.total * 100)}% uangmu dipakai untuk buka`}</span>{money_.installment > 0 && <span>Cicilan {money(money_.installment)} per bulan</span>}</p>
    </section>;
  }
  /** One month as a card: cash left after every monthly payment first, then money in vs money out on a shared scale. */
  function monthCard(title: string, customers: number, month: { revenue: number; hpp: number; profit: number }, fixed: number, installment: number, scale: number) {
    const net = month.profit - installment;
    const loss = net < 0;
    const loan = installment > 0;
    const columns: Bar[] = [{ label: 'Uang masuk', value: month.revenue, tone: 'in' }, { label: 'Uang keluar', value: month.hpp + fixed + installment, tone: 'out' }];
    return <section className={`fr-month${loss ? ' is-bad' : ''}`}>
      <header><h3>{title}</h3><p>{customers} pembeli per hari</p></header>
      <p className="fr-month-result"><span>{loss ? 'Uang berkurang per bulan' : 'Uang bertambah per bulan'}{loan && ', setelah cicilan'}</span><strong>{money(Math.abs(net))}</strong></p>
      <dl className="fr-chart">{columns.map((item) => <div key={item.label} className={`is-${item.tone}`}><dt>{item.label}</dt><dd>{money(item.value)}</dd><i aria-hidden="true" style={share(item.value, scale)} /></div>)}</dl>
      <p className="fr-split">{loan ? `Bahan ${money(month.hpp)} + rutin ${money(fixed)} + cicilan ${money(installment)}` : `Bahan ${money(month.hpp)} + rutin ${money(fixed)}`}</p>
    </section>;
  }
  /** One sentence that says what the numbers below mean, with a way to act on it. */
  function verdict(money_: NonNullable<typeof funds>, quietNet: number, busyNet: number) {
    const to = (route: string, label: string) => <Link to={`${base}/${route}`}>{label}</Link>;
    const check = <> Cek {to('penjualan', 'penjualan')} dan {to('biaya', 'biaya')}.</>;
    // The shortfall card above already says this.
    if (money_.remainder < 0) return null;
    if (busyNet < 0) return <p className="fr-verdict is-bad">Saat sepi maupun ramai, uangmu berkurang tiap bulan.{check}</p>;
    if (quietNet < 0) return <p className="fr-verdict is-bad">Saat ramai uangmu bertambah, tapi saat sepi berkurang {money(-quietNet)} per bulan.{check}</p>;
    if (money_.remainder === 0) return <p className="fr-verdict is-bad">Uangmu bertambah tiap bulan, tapi semua uangmu terpakai untuk buka, jadi tidak ada cadangan. Cek {to('modal', 'modal')}.</p>;
    return <p className="fr-verdict">Dengan isian ini, uangmu bertambah tiap bulan, saat sepi maupun ramai.</p>;
  }
  function empty(text: string) { return <p className="fr-empty">{text}</p>; }
  const salesRows = sales ? { price: salesSource(sales, 'price'), customers: salesSource(sales, 'customersLow'), days: salesSource(sales, 'days') } : null;
  const costRow = (key: keyof typeof costLabels): Row => ({ label: costLabels[key], value: money(costs ? costs[key] : 0), source: costs ? costSource(costs, key) : 'Manual' });
  const sum = (keys: readonly (keyof typeof costLabels)[]) => keys.reduce((total, key) => total + (costs ? costs[key] : 0), 0);
  const salesExample = sales?.source === 'example';
  const costsExample = costs?.source === 'example';
  const installment = funds?.installment ?? 0;
  // Cash left each month once the loan payment is made; this, not operating profit, is what drains the balance.
  const quietNet = result ? result.low.profit - installment : 0;
  const busyNet = result ? result.high.profit - installment : 0;
  // One shared scale, so the quiet and busy bars can be compared by length.
  const monthScale = result ? Math.max(result.high.revenue, result.high.hpp + result.fixed + installment) : 0;
  return <section className="fr-review-step">
    <PlanStepper plan={plan} current={6} />
    <div className="fh-heading"><h1>Periksa rencanamu, satu kali lagi.</h1></div>
    <p className="fr-review-state" role="status">{current ? '✓ Sudah diperiksa' : plan.review ? 'Ada isian yang berubah. Cek dan simpan lagi.' : 'Belum diperiksa'}</p>
    {missing.length > 0 && <section ref={missingRef} className="fr-missing" aria-labelledby="review-missing-title"><h2 id="review-missing-title">Masih ada bagian yang perlu dilengkapi</h2><ul>{missing.map((section) => <li key={section.route}><Link to={`${base}/${section.route}`}>{section.label}<Arrow /></Link></li>)}</ul></section>}
    {shortfall > 0 && funds && <ShortfallCard id="review-shortfall" total={funds.total} investment={funds.investment}>
      <Link className="sf-action" to={`${base}/modal`}>Perbaiki modal</Link>
      <Link className="sf-action is-secondary" to={`${base}/biaya`}>Kurangi biaya</Link>
    </ShortfallCard>}
    {sales && result && funds && <section className="fr-calculation" aria-labelledby="review-calculation-title">
      <div className="fr-group-title is-plain"><h2 id="review-calculation-title">Gambaran singkat</h2><span className="fr-badge">Belum hasil simulasi</span></div>
      {verdict(funds, quietNet, busyNet)}
      {wallet(funds, quietNet)}
      <div className="fr-calculation-grid">
        {monthCard('Saat sepi', sales.customersLow, result.low, result.fixed, installment, monthScale)}
        {monthCard('Saat ramai', sales.customersHigh, result.high, result.fixed, installment, monthScale)}
      </div>
      <p className="fr-footnote">{installment > 0 ? 'Sudah termasuk cicilan. Belum dikurangi pajak.' : 'Belum dikurangi pajak.'}</p>
    </section>}
    <div className="fr-review-grid">
      {group('Usaha dan lokasi', [{ route: 'identitas', text: 'Ubah identitas', label: 'Ubah identitas usaha' }, { route: 'lokasi', text: 'Ubah lokasi', label: 'Ubah lokasi usaha' }], <>
        {rows([{ label: 'Nama usaha', value: plan.name || 'Belum diisi' }, { label: 'Jenis usaha', value: plan.category || 'Belum diisi' }, { label: 'Alamat', value: plan.location || 'Alamat belum diisi', block: true }])}
        {!plan.locationConfirmed && <p className="fr-footnote">Titik lokasi belum dikonfirmasi.</p>}</>)}
      {group('Perkiraan penjualan', [{ route: 'penjualan', text: 'Ubah', label: 'Ubah perkiraan penjualan' }], sales && salesRows ? rows([
        { label: 'Belanja per pembeli', value: money(sales.price), source: salesRows.price },
        { label: 'Pembeli per hari', value: `${sales.customersLow}–${sales.customersHigh} orang`, source: salesRows.customers },
        { label: 'Buka per bulan', value: `${sales.days} hari`, source: salesRows.days },
      ], salesExample) : empty(plan.salesNeedsReview ? 'Lokasi berubah, jadi perkiraan penjualan perlu diisi ulang.' : 'Perkiraan penjualan belum tersimpan.'), salesExample ? 'Dari contoh, bukan data lokasi' : undefined)}
      {group('Biaya usaha', [{ route: 'biaya', text: 'Ubah', label: 'Ubah biaya usaha' }], costs ? <>
        {rows([
          { label: 'Sekali, sebelum buka', value: money(sum(investmentKeys)) },
          { label: 'Rutin tiap bulan', value: money(sum(fixedKeys)) },
          { label: 'Bahan & kemasan per pembeli', value: money(costs.hpp), source: costSource(costs, 'hpp') },
        ], costsExample)}
        <details className="fr-detail"><summary>Lihat rincian biaya</summary>
          <h3>Sekali, sebelum buka</h3>{rows(investmentKeys.map(costRow), costsExample)}
          <h3>Rutin tiap bulan</h3>{rows(fixedKeys.map(costRow), costsExample)}
        </details></> : empty('Biaya usaha belum tersimpan.'), costsExample ? 'Dari contoh, bukan harga pasar' : undefined)}
      {group('Modal dan pinjaman', [{ route: 'modal', text: 'Ubah', label: 'Ubah modal dan pinjaman' }], funding ? rows([
        { label: 'Modal', value: money(funding.ownCapital) },
        { label: 'Uang pinjaman', value: funding.usesLoan ? money(funding.principal) : 'Tanpa pinjaman' },
        ...(funding.usesLoan ? [{ label: 'Bunga per tahun', value: `${funding.annualRate}%` }, { label: 'Lama cicilan', value: `${funding.months} bulan` }] : []),
      ]) : empty('Modal belum tersimpan.'))}
    </div>
    {/* Open, not folded away: these are the limits a reader needs before trusting the numbers. */}
    <section className="fs-know" aria-labelledby="review-know-title">
      <h2 id="review-know-title">Hal yang perlu kamu tahu</h2>
      <ul>
        <li>Semua angka di halaman ini perkiraan dari isianmu, bukan jaminan usahamu layak atau akan berhasil.</li>
        {funds && <li>{funding?.usesLoan ? 'Sisa uang belum termasuk stok awal, biaya tambahan pinjaman, asuransi, atau uang cadangan.' : 'Sisa uang belum termasuk stok awal, asuransi, atau uang cadangan.'}</li>}
        <li>Uang bulanan belum dikurangi pajak dan penurunan nilai peralatan. Biaya sebelum buka tidak dipotong lagi dari uang bulanan.</li>
        {funding?.usesLoan && <li>Cicilan dihitung sama besar tiap bulan dengan bunga tetap (bunga per bulan = bunga per tahun ÷ 12). Cicilan pertama dibayar satu bulan setelah pinjaman cair.</li>}
        {sales && <li>Saat dihitung, jumlah pembeli dicoba berkali-kali di antara angka sepi dan ramai; angka di sekitar tengah lebih sering muncul. Harga biasanya bergeser sekitar 5% dan jumlah pembeli sekitar 8%. Satu pembeli dianggap belanja sekali sehari.</li>}
        <li>Uang jaminan sewa adalah uang titipan ke pemilik tempat.</li>
      </ul>
    </section>
    {missing.length > 0 ? <p className="fr-blocked" id="review-blocked">Lengkapi {missing.map((section) => section.label.toLowerCase()).join(', ')} dulu sebelum melihat perkiraan.</p>
      : !current && !shortfall && <div className={`fr-ack-field${ackError ? ' is-invalid' : ''}`}>
        <label className="fr-ack" htmlFor="review-ack"><input ref={ackRef} id="review-ack" type="checkbox" checked={acknowledged} aria-invalid={ackError || undefined} aria-describedby={ackError ? 'review-ack-error' : undefined}
          onChange={(event) => { setAcknowledged(event.target.checked); setAckError(false); setError(''); }} /><span id="review-ack-text">Saya sudah memeriksa isian di atas, termasuk angka contoh yang dipakai.</span></label>
        {ackError && <p className="fr-ack-error" id="review-ack-error" role="alert">Centang pernyataan ini dulu, lalu lihat perkiraan.</p>}
      </div>}
    <StepActions status={<>{shortfall > 0 && <p className="sf-reason-bar" id="review-short">Simulasi belum bisa dijalankan karena uang masih kurang {shortAmount(shortfall)}.</p>}{error && <p className="fr-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</p>}</>}>
      {current && !shortfall ? <Link className="fh-primary" to={`${base}/simulasi`}>Buka simulasi<Arrow /></Link>
        // Stays focusable while blocked: pressing it leads to the cause instead of doing nothing.
        : <button type="button" className="fh-primary" aria-disabled={blocked || shortfall > 0 || undefined} aria-describedby={shortfall > 0 ? 'review-short' : missing.length > 0 ? 'review-blocked' : !acknowledged ? 'review-ack-text' : undefined} onClick={save}>Simpan & jalankan simulasi<Arrow /></button>}
    </StepActions>
  </section>;
}
function Arrow() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg>; }
