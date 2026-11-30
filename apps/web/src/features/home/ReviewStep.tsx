import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { costSummary, isCostAssumptions, fixedKeys, investmentKeys, costSource } from './costs';
import { isSalesAssumptions, salesSource } from './sales';
import { fundingSummary, isFundingAssumptions } from './funding';
import { isReviewCurrent, missingAssumptions, reviewSnapshot } from './review';
import { Limits, PlanStepper, StepActions } from './StepChrome';
import './review-step.css';
import './step-buttons.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: Math.abs(value) > 0 && Math.abs(value) < 1 ? 4 : 0 }).format(value);
const costLabels = { equipment: 'Peralatan', renovation: 'Renovasi dan persiapan', deposit: 'Uang jaminan sewa', rent: 'Sewa tempat', wages: 'Gaji karyawan', utilities: 'Listrik dan air', internet: 'Internet', other: 'Lainnya' };

const ICONS = {
  store: 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-6h4v6',
  tag: 'M3 12V3h9l9 9-9 9zM7.5 7.5h.01',
  pin: 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  wallet: 'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11M16 13.5h.01',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6.5 6.5 0 0 1 3.5 6',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  bank: 'M3 9l9-5 9 5M5 9v9M10 9v9M14 9v9M19 9v9M3 21h18',
  percent: 'M5 19 19 5M7 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
};
type IconName = keyof typeof ICONS;
type Tile = { icon: IconName; label: string; value: ReactNode; source?: string; wide?: boolean };
type Bar = { label: string; value: number; tone: 'in' | 'out' };
type CostRow = { label: string; value: number; source: string };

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
  const errorRef = useRef<HTMLParagraphElement>(null);
  const navigate = useNavigate();
  const missing = missingAssumptions(plan);
  // Sales flagged for review (the location moved) are not current, so nothing downstream may compute from them.
  const sales = isSalesAssumptions(plan.sales) && !plan.salesNeedsReview ? plan.sales : null;
  const costs = isCostAssumptions(plan.costs) ? plan.costs : null;
  const funding = isFundingAssumptions(plan.funding) ? plan.funding : null;
  const result = costs && sales ? costSummary(costs, sales) : null;
  const funds = result && funding ? fundingSummary(funding, result.investment) : null;
  const base = `/beranda/rencana/${plan.id}`;
  function save() {
    if (missing.length || !acknowledged) { setError(missing.length ? 'Lengkapi bagian yang belum tersedia sebelum menyimpan tinjauan.' : 'Centang pernyataan bahwa kamu sudah memeriksa isian.'); requestAnimationFrame(() => { errorRef.current?.focus(); if (!missing.length) document.getElementById('review-ack')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }); return; }
    if (!onSave({ ...plan, step: 6, review: { snapshot: reviewSnapshot(plan), reviewedAt: new Date().toISOString() } })) { setError('Tinjauan belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Pilihanmu tetap ada di halaman ini.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    setError('');
    navigate(`${base}/simulasi`);
  }
  function group(title: string, route: string, children: ReactNode, badge?: string) {
    return <section className="fr-review-group"><div className="fr-group-title"><h2>{title}</h2>{badge && <span className="fr-badge">{badge}</span>}<Link to={`${base}/${route}`} aria-label={`Ubah ${title.toLowerCase()}`}>Ubah<Arrow /></Link></div>{children}</section>;
  }
  /** Big value tiles. A section-wide "example" badge already covers the rows, so only other origins get their own tag. */
  function tiles(items: Tile[], covered = false) {
    return <dl className="fr-tiles">{items.map((item) => { const tag = sourceTag(item.source); return <div key={item.label} className={`fr-card fr-tile${item.wide ? ' is-wide' : ''}`}>
      <dt><Icon name={item.icon} />{item.label}</dt>
      <dd>{item.value}{tag && !(covered && tag === 'Contoh') && <span className="fr-source">{tag}</span>}</dd>
    </div>; })}</dl>;
  }
  /** One cost group: a dark header with the total, then each cost with a bar showing its share of that total. */
  function costCard(title: string, rows: CostRow[], covered: boolean) {
    const total = rows.reduce((sum, item) => sum + item.value, 0);
    return <section className="fr-card fr-cost">
      <header><h3>{title}</h3><p><span>Total</span><strong>{money(total)}</strong></p></header>
      <dl>{rows.map((item) => { const tag = sourceTag(item.source); return <div key={item.label}>
        <dt>{item.label}{tag && !(covered && tag === 'Contoh') && <span className="fr-source">{tag}</span>}</dt>
        <dd>{money(item.value)}</dd>
        <i className="fr-track" aria-hidden="true" style={share(item.value, total)} />
      </div>; })}</dl>
    </section>;
  }
  /** Dark "balance" card: what is left (or missing) to open, and how much of the money opening uses up. */
  function wallet(money_: NonNullable<typeof funds>) {
    const short = money_.remainder < 0;
    return <section className={`fr-wallet${money_.remainder <= 0 ? ' is-bad' : ''}`}>
      <h3>Uang untuk mulai</h3>
      <p className="fr-wallet-result"><span>{short ? 'Uang masih kurang' : 'Sisa uang'}</span><strong>{money(Math.abs(money_.remainder))}</strong></p>
      <dl className="fr-wallet-flow">
        <div><dt>Biaya sebelum buka</dt><dd>{money(money_.investment)}</dd></div>
        <div><dt>Uang disiapkan</dt><dd>{money(money_.total)}</dd></div>
      </dl>
      <i className="fr-track" aria-hidden="true" style={share(money_.investment, money_.total || money_.investment)} />
      <p className="fr-wallet-foot"><span>{money_.total <= 0 ? 'Belum ada uang disiapkan' : short ? `Uangmu baru cukup untuk ${Math.floor(money_.total / money_.investment * 100)}% biaya buka` : `${Math.floor(money_.investment / money_.total * 100)}% uangmu dipakai untuk buka`}</span><span>Cicilan {money(money_.installment)} per bulan</span></p>
    </section>;
  }
  /** One month as a card: verdict first, then two tall bars (money in, money out) on a shared scale. */
  function monthCard(title: string, customers: number, month: { revenue: number; hpp: number; profit: number }, fixed: number, scale: number) {
    const loss = month.profit < 0;
    const columns: Bar[] = [{ label: 'Uang masuk', value: month.revenue, tone: 'in' }, { label: 'Uang keluar', value: month.hpp + fixed, tone: 'out' }];
    return <section className={`fr-month${loss ? ' is-bad' : ''}`}>
      <header><Icon name="people" /><div><h3>{title}</h3><p>{customers} pembeli per hari</p></div></header>
      <div className="fr-card">
        <p className="fr-month-result"><span>{loss ? 'Rugi per bulan' : 'Untung per bulan'}</span><strong>{money(Math.abs(month.profit))}</strong></p>
        <dl className="fr-chart">{columns.map((item) => <div key={item.label} className={`is-${item.tone}`}><dt>{item.label}</dt><dd>{money(item.value)}</dd><i aria-hidden="true" style={share(item.value, scale)} /></div>)}</dl>
        <p className="fr-split">Bahan {money(month.hpp)} + rutin {money(fixed)}</p>
      </div>
    </section>;
  }
  function empty(text: string) { return <div className="fr-card fr-empty"><p>{text}</p></div>; }
  const salesRows = sales ? { price: salesSource(sales, 'price'), customers: salesSource(sales, 'customersLow'), days: salesSource(sales, 'days') } : null;
  const costRow = (key: keyof typeof costLabels): CostRow => ({ label: costLabels[key], value: costs ? costs[key] : 0, source: costs ? costSource(costs, key) : 'Manual' });
  const salesExample = sales?.source === 'example';
  const costsExample = costs?.source === 'example';
  // One shared scale, so the quiet and busy bars can be compared by length.
  const monthScale = result ? Math.max(result.high.revenue, result.high.hpp + result.fixed) : 0;
  return <section className="fr-review-step">
    <PlanStepper plan={plan} current={6} />
    <div className="fh-heading"><h1>Periksa rencanamu, satu kali lagi.</h1></div>
    <p className="fr-review-state" role="status">{current ? '✓ Sudah diperiksa' : plan.review ? 'Ada isian yang berubah. Cek dan simpan lagi.' : 'Belum diperiksa'}</p>
    {missing.length > 0 && <section className="fr-missing" aria-labelledby="review-missing-title"><h2 id="review-missing-title">Masih ada bagian yang perlu dilengkapi</h2><ul>{missing.map((section) => <li key={section.route}><Link to={`${base}/${section.route}`}>{section.label}<Arrow /></Link></li>)}</ul></section>}
    {sales && result && funds && <section className="fr-calculation" aria-labelledby="review-calculation-title">
      <div className="fr-group-title"><h2 id="review-calculation-title">Gambaran singkat</h2><span className="fr-badge">Belum hasil simulasi</span></div>
      {wallet(funds)}
      <div className="fr-calculation-grid">
        {monthCard('Saat sepi', sales.customersLow, result.low, result.fixed, monthScale)}
        {monthCard('Saat ramai', sales.customersHigh, result.high, result.fixed, monthScale)}
      </div>
      {(funds.remainder <= 0 || result.low.profit < 0 || result.high.profit < 0) && <ul className="fr-concerns">
        {funds.remainder <= 0 && <li>{funds.remainder < 0 ? 'Uangmu belum cukup untuk buka usaha.' : 'Uangmu habis sebelum usaha berjalan.'}</li>}
        {(result.low.profit < 0 || result.high.profit < 0) && <li>{result.high.profit < 0 ? 'Sepi maupun ramai masih rugi.' : 'Saat sepi masih rugi.'} Cek penjualan dan biaya.</li>}
      </ul>}
      <p className="fr-footnote">Belum dikurangi cicilan dan pajak.</p>
    </section>}
    <div className="fr-review-grid">
      {group('Identitas usaha', 'identitas', tiles([{ icon: 'store', label: 'Nama usaha', value: plan.name || 'Belum diisi' }, { icon: 'tag', label: 'Jenis usaha', value: plan.category || 'Belum diisi' }]))}
      {group('Lokasi usaha', 'lokasi', <>{tiles([{ icon: 'pin', label: 'Alamat', value: plan.location || 'Alamat belum diisi', wide: true }])}{!plan.locationConfirmed && <p className="fr-footnote">Titik lokasi belum dikonfirmasi.</p>}</>)}
      {group('Perkiraan penjualan', 'penjualan', sales && salesRows ? tiles([
        { icon: 'wallet', label: 'Belanja per pembeli', value: money(sales.price), source: salesRows.price },
        { icon: 'people', label: 'Pembeli per hari', value: `${sales.customersLow}–${sales.customersHigh} orang`, source: salesRows.customers },
        { icon: 'calendar', label: 'Buka per bulan', value: `${sales.days} hari`, source: salesRows.days },
      ], salesExample) : empty(plan.salesNeedsReview ? 'Lokasi berubah, jadi perkiraan penjualan perlu diisi ulang.' : 'Perkiraan penjualan belum tersimpan.'), salesExample ? 'Dari contoh, bukan data lokasi' : undefined)}
      {group('Biaya usaha', 'biaya', costs ? <div className="fr-costs">
        {costCard('Sekali, sebelum buka', investmentKeys.map(costRow), !!costsExample)}
        {costCard('Rutin tiap bulan', fixedKeys.map(costRow), !!costsExample)}
        {tiles([{ icon: 'tag', label: 'Bahan & kemasan per pembeli', value: money(costs.hpp), source: costSource(costs, 'hpp'), wide: true }], costsExample)}
      </div> : empty('Biaya usaha belum tersimpan.'), costsExample ? 'Dari contoh, bukan harga pasar' : undefined)}
      {group('Modal dan pinjaman', 'modal', funding ? tiles([
        { icon: 'wallet', label: 'Uang sendiri', value: money(funding.ownCapital) },
        { icon: 'bank', label: 'Uang pinjaman', value: funding.usesLoan ? money(funding.principal) : 'Tanpa pinjaman' },
        ...(funding.usesLoan ? [{ icon: 'percent' as const, label: 'Bunga per tahun', value: `${funding.annualRate}%` }, { icon: 'calendar' as const, label: 'Lama cicilan', value: `${funding.months} bulan` }] : []),
      ]) : empty('Pendanaan belum tersimpan.'))}
    </div>
    <Limits title="Hal yang perlu kamu tahu">
      {sales && <p>Di simulasi, jumlah pembeli dicoba berkali-kali di antara angka sepi dan ramai; angka di sekitar tengah lebih sering muncul. Harga dan jumlah pembeli tiap bulan juga dibuat naik-turun (simpangan 5% untuk harga, 8% untuk pembeli). Satu pembeli dianggap membeli satu kali per hari.</p>}
      {funding?.usesLoan && <p>Cicilan dihitung sama besar tiap bulan (anuitas) dengan bunga tetap; bunga per bulan = bunga per tahun ÷ 12. Cicilan pertama dibayar satu bulan setelah pinjaman cair. Biaya tambahan pinjaman belum dihitung.</p>}
      <p>Bahan dan kemasan adalah biaya langsung untuk satu pembelian. Uang jaminan sewa adalah uang titipan ke pemilik tempat.</p>
      <p>Untung bulanan di halaman ini belum dikurangi pajak, bunga, dan penurunan nilai peralatan; cicilan ditampilkan terpisah. Biaya sebelum buka tidak dipotong lagi dari untung bulanan. Sisa uang belum memperhitungkan stok awal, biaya pinjaman, asuransi, atau uang cadangan.</p>
      <p>Simulasi memakai isian yang sudah kamu periksa, dan isian itu tetap bisa diubah. Hasilnya hanya perkiraan, bukan jaminan usahamu layak atau akan berhasil.</p>
    </Limits>
    {missing.length > 0 ? <p className="fr-blocked" id="review-blocked">Lengkapi {missing.map((section) => section.label.toLowerCase()).join(', ')} dulu sebelum melihat perkiraan.</p>
      : !current && <label className={`fr-ack${error && !acknowledged ? ' is-alert' : ''}`} htmlFor="review-ack"><input id="review-ack" type="checkbox" checked={acknowledged} aria-invalid={error && !acknowledged ? true : undefined} onChange={(event) => { setAcknowledged(event.target.checked); setError(''); }} /><span>Saya sudah memeriksa isian di atas, termasuk angka contoh yang dipakai.</span></label>}
    <StepActions status={error && <p className="fr-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</p>}>
      {current ? <Link className="fh-primary" to={`${base}/simulasi`}>Lihat perkiraan usahaku<Arrow /></Link>
        : <button type="button" className="fh-primary" disabled={missing.length > 0} aria-describedby={missing.length > 0 ? 'review-blocked' : undefined} onClick={save}>Simpan & lihat perkiraan<Arrow /></button>}
    </StepActions>
  </section>;
}
function Arrow() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg>; }
function Icon({ name }: { name: IconName }) { return <span className="fr-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg></span>; }
