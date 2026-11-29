import { useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Plan } from './plans';
import { costSummary, isCostAssumptions, fixedKeys, investmentKeys, costSource } from './costs';
import { isSalesAssumptions, salesSource } from './sales';
import { fundingSummary, isFundingAssumptions } from './funding';
import { isReviewCurrent, missingAssumptions, reviewSnapshot } from './review';
import { Limits, PlanStepper, StepActions } from './StepChrome';
import './review-step.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: Math.abs(value) > 0 && Math.abs(value) < 1 ? 4 : 0 }).format(value);
const costLabels = { equipment: 'Peralatan', renovation: 'Renovasi dan persiapan', deposit: 'Deposit sewa', rent: 'Sewa tempat', wages: 'Gaji', utilities: 'Listrik dan air', internet: 'Internet', other: 'Biaya tetap lainnya' };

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
    if (missing.length || !acknowledged) { setError(missing.length ? 'Lengkapi bagian yang belum tersedia sebelum menyimpan tinjauan.' : 'Centang pernyataan bahwa kamu sudah memeriksa asumsi.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    if (!onSave({ ...plan, step: 6, review: { snapshot: reviewSnapshot(plan), reviewedAt: new Date().toISOString() } })) { setError('Tinjauan belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Pilihanmu tetap ada di halaman ini.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    setError('');
    navigate(`${base}/simulasi`);
  }
  function group(title: string, route: string, children: ReactNode) { return <section className="fr-review-group"><div className="fr-group-title"><h2>{title}</h2><Link to={`${base}/${route}`} aria-label={`Ubah ${title.toLowerCase()}`}>Ubah<Arrow /></Link></div>{children}</section>; }
  function row(label: string, value: ReactNode) { return <div key={label}><dt>{label}</dt><dd>{value}</dd></div>; }
  /** Own entries are the default; only non-manual sources get a tag, so "contoh" stands out instead of drowning in "Manual". */
  function tag(source: string) { return source === 'Manual' ? null : <span className="fr-source">{source}</span>; }
  return <section className="fr-review-step">
    <PlanStepper plan={plan} current={6} />
    <div className="fh-heading"><h1>Periksa rencanamu, satu kali lagi.</h1><p>Ini ringkasan data yang sudah kamu simpan. Ubah bagian yang perlu sebelum menyiapkan simulasi.</p></div>
    <p className="fr-review-state" role="status">{current ? 'Tinjauan tersimpan dan sesuai dengan asumsi saat ini.' : plan.review ? 'Ada perubahan sejak tinjauan terakhir. Periksa dan simpan ulang.' : 'Rencana ini belum ditinjau.'}</p>
    {missing.length > 0 && <section className="fr-missing" aria-labelledby="review-missing-title"><h2 id="review-missing-title">Masih ada bagian yang perlu dilengkapi</h2><ul>{missing.map((section) => <li key={section.route}><Link to={`${base}/${section.route}`}>{section.label}<Arrow /></Link></li>)}</ul></section>}
    <div className="fr-review-grid">
      {group('Identitas usaha', 'identitas', <dl>{row('Nama usaha', plan.name || 'Belum diisi')}{row('Jenis usaha', plan.category || 'Belum diisi')}</dl>)}
      {group('Lokasi usaha', 'lokasi', <><p>{plan.location || 'Alamat belum diisi'}</p><p className="fr-note">{plan.locationConfirmed ? 'Titik lokasi sudah dikonfirmasi.' : 'Titik lokasi belum dikonfirmasi.'}</p></>)}
      {group('Perkiraan penjualan', 'penjualan', sales ? <>{sales.source === 'example' && <p className="fr-example">Berawal dari contoh, termasuk jika sudah diubah. Bukan perkiraan permintaan dari lokasi.</p>}<dl>{row('Harga per transaksi', <>{money(sales.price)}{tag(salesSource(sales, 'price'))}</>)}{row('Pelanggan per hari', <>{`${sales.customersLow}–${sales.customersHigh}`}{tag(salesSource(sales, 'customersLow'))}</>)}{row('Hari buka per bulan', <>{`${sales.days} hari`}{tag(salesSource(sales, 'days'))}</>)}</dl></> : <p className="fr-missing-note">{plan.salesNeedsReview ? 'Lokasi berubah, jadi perkiraan penjualan perlu diisi ulang.' : 'Perkiraan penjualan belum tersimpan.'}</p>)}
      {group('Biaya usaha', 'biaya', costs ? <>{costs.source === 'example' && <p className="fr-example">Berawal dari contoh, termasuk jika sudah diubah. Bukan harga pasar.</p>}<h3>Investasi awal</h3><dl>{investmentKeys.map((key) => row(costLabels[key], <>{money(costs[key])}{tag(costSource(costs, key))}</>))}</dl><h3>Biaya langsung</h3><dl>{row('HPP per transaksi', <>{money(costs.hpp)}{tag(costSource(costs, 'hpp'))}</>)}</dl><h3>Biaya tetap per bulan</h3><dl>{fixedKeys.map((key) => row(costLabels[key], <>{money(costs[key])}{tag(costSource(costs, key))}</>))}</dl></> : <p>Biaya usaha belum tersimpan.</p>)}
      {group('Modal dan pinjaman', 'modal', funding ? <><dl>{row('Modal sendiri', money(funding.ownCapital))}{row('Pinjaman', funding.usesLoan ? money(funding.principal) : 'Tanpa pinjaman')}{funding.usesLoan && <>{row('Bunga per tahun', `${funding.annualRate}%`)}{row('Tenor', `${funding.months} bulan`)}</>}</dl></> : <p>Pendanaan belum tersimpan.</p>)}
    </div>
    {result && funds && <section className="fr-calculation" aria-labelledby="review-calculation-title"><h2 id="review-calculation-title">Gambaran dari asumsi tersimpan</h2><p>Perhitungan sederhana, belum hasil simulasi.</p><div className="fr-calculation-grid">{(['low', 'high'] as const).map((key) => <section key={key}><h3>{key === 'low' ? 'Jika sepi' : 'Jika ramai'} · per bulan</h3><dl>{row('Omzet', money(result[key].revenue))}{row('HPP', `− ${money(result[key].hpp)}`)}{row('Biaya tetap', `− ${money(result.fixed)}`)}{row(result[key].profit < 0 ? 'Rugi operasional' : 'Laba operasional', money(result[key].profit))}</dl></section>)}<section><h3>Dana untuk memulai</h3><dl>{row('Total dana', money(funds.total))}{row('Investasi awal', `− ${money(funds.investment)}`)}{row(funds.remainder < 0 ? 'Kekurangan investasi' : 'Dana tersisa', money(Math.abs(funds.remainder)))}{row('Cicilan per bulan', money(funds.installment))}</dl></section></div>
      {funds.remainder <= 0 && <p className="fr-concern">{funds.remainder < 0 ? 'Dana belum menutup investasi awal.' : 'Dana habis untuk investasi awal.'} Belum ada sisa untuk operasional dari pendanaan ini.</p>}
      {(result.low.profit < 0 || result.high.profit < 0) && <p className="fr-concern">Ada kondisi penjualan yang menghasilkan rugi operasional. Periksa kembali asumsi penjualan dan biaya.</p>}
    </section>}
    <p className="fr-sources">Semua angka adalah isianmu sendiri, kecuali yang bertanda sumbernya.</p>
    <Limits>
      {sales && <p>Pelanggan memakai distribusi segitiga dari rentang sepi sampai ramai. Harga memakai simpangan 5% dan perubahan bulanan pelanggan memakai simpangan 8%. Satu pelanggan diasumsikan bertransaksi satu kali per hari.</p>}
      {funding?.usesLoan && <p>Pinjaman dihitung anuitas dengan bunga tetap; bunga bulanan = bunga tahunan ÷ 12. Cicilan pertama satu bulan setelah pencairan. Belum termasuk biaya tambahan.</p>}
      <p>Laba operasional belum dikurangi pajak, bunga, dan penyusutan; cicilan ditampilkan terpisah. Investasi awal tidak dikurangkan lagi dari laba bulanan. Dana tersisa belum memasukkan persediaan awal, biaya pinjaman, asuransi, atau cadangan kas.</p>
      <p>Simulasi memakai asumsi yang ditinjau dan tetap dapat diubah. Hasilnya proyeksi berdasarkan model, bukan kepastian kelayakan usaha.</p>
    </Limits>
    {missing.length > 0 ? <p className="fr-blocked" id="review-blocked">Lengkapi {missing.map((section) => section.label.toLowerCase()).join(', ')} dulu sebelum menjalankan simulasi.</p>
      : !current && <label className="fr-ack" htmlFor="review-ack"><input id="review-ack" type="checkbox" checked={acknowledged} onChange={(event) => { setAcknowledged(event.target.checked); setError(''); }} /><span>Saya sudah memeriksa asumsi di atas, termasuk angka contoh yang digunakan.</span></label>}
    <StepActions status={error && <p className="fr-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</p>}>
      {current ? <Link className="fh-primary" to={`${base}/simulasi`}>Jalankan simulasi arus kas<Arrow /></Link>
        : <button type="button" className="fh-primary" disabled={missing.length > 0} aria-describedby={missing.length > 0 ? 'review-blocked' : undefined} onClick={save}>Simpan & jalankan simulasi<Arrow /></button>}
    </StepActions>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
