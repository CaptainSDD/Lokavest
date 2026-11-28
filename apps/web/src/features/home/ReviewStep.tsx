import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Plan } from './plans';
import { costSummary, isCostAssumptions, fixedKeys, investmentKeys, costSource } from './costs';
import { isSalesAssumptions, salesSource } from './sales';
import { fundingSummary, isFundingAssumptions } from './funding';
import { isReviewCurrent, missingAssumptions, reviewSnapshot } from './review';
import './review-step.css';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: Math.abs(value) > 0 && Math.abs(value) < 1 ? 4 : 0 }).format(value);
const costLabels = { equipment: 'Peralatan', renovation: 'Renovasi dan persiapan', deposit: 'Deposit sewa', rent: 'Sewa tempat', wages: 'Gaji', utilities: 'Listrik dan air', internet: 'Internet', other: 'Biaya tetap lainnya' };

export default function ReviewStep({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => boolean }) {
  const current = isReviewCurrent(plan);
  const [acknowledged, setAcknowledged] = useState(current);
  const [error, setError] = useState('');
  const errorRef = useRef<HTMLParagraphElement>(null);
  const missing = missingAssumptions(plan);
  const sales = isSalesAssumptions(plan.sales) ? plan.sales : null;
  const costs = isCostAssumptions(plan.costs) ? plan.costs : null;
  const funding = isFundingAssumptions(plan.funding) ? plan.funding : null;
  const result = costs && sales ? costSummary(costs, sales) : null;
  const funds = result && funding ? fundingSummary(funding, result.investment) : null;
  const base = `/beranda/rencana/${plan.id}`;
  function save() {
    if (missing.length || !acknowledged) { setError(missing.length ? 'Lengkapi bagian yang belum tersedia sebelum menyimpan tinjauan.' : 'Centang pernyataan bahwa kamu sudah memeriksa asumsi.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    if (!onSave({ ...plan, step: 6, review: { snapshot: reviewSnapshot(plan), reviewedAt: new Date().toISOString() } })) { setError('Tinjauan belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Pilihanmu tetap ada di halaman ini.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    setError('');
  }
  function group(title: string, route: string, children: ReactNode) { return <section className="fr-review-group"><div className="fr-group-title"><h2>{title}</h2><Link to={`${base}/${route}`} aria-label={`Ubah ${title.toLowerCase()}`}>Ubah<Arrow /></Link></div>{children}</section>; }
  function row(label: string, value: ReactNode) { return <div key={label}><dt>{label}</dt><dd>{value}</dd></div>; }
  return <section className="fr-review-step">
    <Link className="fh-back" to={`${base}/modal`}><Arrow back />Kembali ke pendanaan</Link>
    <p className="fh-step-label">Langkah 6 dari 6 · Tinjau asumsi</p><progress value={6} max={6} aria-label="Langkah 6 dari 6" />
    <div className="fh-heading"><h1>Periksa rencanamu, satu kali lagi.</h1><p>Ini ringkasan data yang sudah kamu simpan. Ubah bagian yang perlu sebelum menyiapkan simulasi.</p></div>
    <p className="fr-review-state" role="status">{current ? 'Tinjauan tersimpan dan sesuai dengan asumsi saat ini.' : plan.review ? 'Ada perubahan sejak tinjauan terakhir. Periksa dan simpan ulang.' : 'Rencana ini belum ditinjau.'}</p>
    {missing.length > 0 && <section className="fr-missing" aria-labelledby="review-missing-title"><h2 id="review-missing-title">Masih ada bagian yang perlu dilengkapi</h2><ul>{missing.map((section) => <li key={section.route}><Link to={`${base}/${section.route}`}>{section.label}<Arrow /></Link></li>)}</ul></section>}
    <div className="fr-review-grid">
      {group('Identitas usaha', 'identitas', <dl>{row('Nama usaha', plan.name || 'Belum diisi')}{row('Jenis usaha', plan.category || 'Belum diisi')}</dl>)}
      {group('Lokasi usaha', 'lokasi', <><p>{plan.location || 'Alamat belum diisi'}</p>{plan.coordinates && <p className="fr-coordinates">{plan.coordinates.lat.toFixed(6)}, {plan.coordinates.lng.toFixed(6)}</p>}<p className="fr-note">{plan.locationConfirmed ? 'Titik lokasi sudah dikonfirmasi.' : 'Titik lokasi belum dikonfirmasi.'}</p></>)}
      {group('Perkiraan penjualan', 'penjualan', sales && !plan.salesNeedsReview ? <>{sales.source === 'example' && <p className="fr-example">Berawal dari contoh, termasuk jika sudah diubah. Bukan perkiraan permintaan dari lokasi.</p>}<dl>{row('Harga rata-rata per transaksi', money(sales.price) + ' · ' + salesSource(sales, 'price'))}{row('Pelanggan per hari', `${sales.customersLow}–${sales.customersHigh}` + ' · ' + [salesSource(sales, 'customersLow'), salesSource(sales, 'customersHigh')].join(' / '))}{row('Hari buka per bulan', `${sales.days} hari` + ' · ' + salesSource(sales, 'days'))}</dl><p className="fr-note">Pelanggan memakai distribusi segitiga dari rentang sepi sampai ramai. Harga memakai simpangan 5% dan perubahan bulanan pelanggan memakai simpangan 8%. Satu pelanggan diasumsikan bertransaksi satu kali per hari.</p></> : <p>Perkiraan penjualan belum tersimpan.</p>)}
      {group('Biaya usaha', 'biaya', costs ? <>{costs.source === 'example' && <p className="fr-example">Berawal dari contoh, termasuk jika sudah diubah. Bukan harga pasar.</p>}<h3>Investasi awal</h3><dl>{investmentKeys.map((key) => row(costLabels[key], money(costs[key]) + ' · ' + costSource(costs, key)))}</dl><h3>Biaya langsung</h3><dl>{row('HPP per transaksi', money(costs.hpp) + ' · ' + costSource(costs, 'hpp'))}</dl><h3>Biaya tetap per bulan</h3><dl>{fixedKeys.map((key) => row(costLabels[key], money(costs[key]) + ' · ' + costSource(costs, key)))}</dl></> : <p>Biaya usaha belum tersimpan.</p>)}
      {group('Modal dan pinjaman', 'modal', funding ? <><dl>{row('Modal sendiri', money(funding.ownCapital) + ' · Manual')}{row('Pinjaman', funding.usesLoan ? money(funding.principal) : 'Tanpa pinjaman')}{funding.usesLoan && <>{row('Bunga per tahun', `${funding.annualRate}%`)}{row('Tenor', `${funding.months} bulan`)}</>}</dl>{funding.usesLoan && <p className="fr-note">Anuitas dengan bunga tetap; bunga bulanan = bunga tahunan ÷ 12. Cicilan pertama satu bulan setelah pencairan. Belum termasuk biaya tambahan.</p>}</> : <p>Pendanaan belum tersimpan.</p>)}
    </div>
    {result && funds && <section className="fr-calculation" aria-labelledby="review-calculation-title"><h2 id="review-calculation-title">Gambaran dari asumsi tersimpan</h2><p>Perhitungan sederhana, belum hasil simulasi.</p><div className="fr-calculation-grid">{(['low', 'high'] as const).map((key) => <section key={key}><h3>{key === 'low' ? 'Jika sepi' : 'Jika ramai'} · per bulan</h3><dl>{row('Omzet', money(result[key].revenue))}{row('HPP', `− ${money(result[key].hpp)}`)}{row('Biaya tetap', `− ${money(result.fixed)}`)}{row(result[key].profit < 0 ? 'Rugi operasional' : 'Laba operasional', money(result[key].profit))}</dl></section>)}<section><h3>Dana untuk memulai</h3><dl>{row('Total dana', money(funds.total))}{row('Investasi awal', `− ${money(funds.investment)}`)}{row(funds.remainder < 0 ? 'Kekurangan investasi' : 'Dana tersisa', money(Math.abs(funds.remainder)))}{row('Cicilan per bulan', money(funds.installment))}</dl></section></div>
      {funds.remainder <= 0 && <p className="fr-concern">{funds.remainder < 0 ? 'Dana belum menutup investasi awal.' : 'Dana habis untuk investasi awal.'} Belum ada sisa untuk operasional dari pendanaan ini.</p>}
      {(result.low.profit < 0 || result.high.profit < 0) && <p className="fr-concern">Ada kondisi penjualan yang menghasilkan rugi operasional. Periksa kembali asumsi penjualan dan biaya.</p>}
      <p className="fr-note">Laba operasional belum dikurangi pajak, bunga, dan penyusutan; cicilan ditampilkan terpisah. Investasi awal tidak dikurangkan lagi dari laba bulanan. Dana tersisa belum memasukkan persediaan awal, biaya pinjaman, asuransi, atau cadangan kas. Angka ini belum menunjukkan saldo kas, balik modal, atau modal aman.</p>
    </section>}
    <div className="fr-review-actions">
      <label className="fr-ack" htmlFor="review-ack"><input id="review-ack" type="checkbox" checked={acknowledged} disabled={missing.length > 0} onChange={(event) => { setAcknowledged(event.target.checked); setError(''); }} /><span>Saya sudah memeriksa asumsi yang tersimpan, termasuk angka contoh yang digunakan.</span></label>
      {error && <p className="fr-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</p>}
      <button type="button" className={current ? 'fh-secondary' : 'fh-primary'} disabled={missing.length > 0} onClick={save}>{current ? 'Simpan tinjauan lagi' : 'Simpan tinjauan'}<Arrow /></button>
      {current && <Link className="fh-primary" to={`${base}/simulasi`}>Jalankan simulasi arus kas<Arrow /></Link>}
      <Link className="fh-secondary" to="/beranda">Kembali ke Beranda</Link><p className="fh-caption">Simulasi memakai asumsi yang ditinjau dan tetap dapat diubah. Hasilnya proyeksi berdasarkan model, bukan kepastian kelayakan usaha.</p>
    </div>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
