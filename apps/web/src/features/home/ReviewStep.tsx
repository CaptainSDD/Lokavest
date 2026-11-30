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
const costLabels = { equipment: 'Peralatan', renovation: 'Renovasi dan persiapan', deposit: 'Uang jaminan sewa', rent: 'Sewa tempat', wages: 'Gaji karyawan', utilities: 'Listrik dan air', internet: 'Internet', other: 'Biaya rutin lainnya' };

type Item = { label: string; value: ReactNode; hint?: string; source?: string };

/** Shorter wording for this page only; the stored source labels (also used elsewhere) stay as they are. */
function sourceTag(source = 'Manual') {
  if (source === 'Manual') return null;
  if (source.startsWith('Manual')) return 'Sudah kamu ubah';
  return source === 'Dari analisis lokasi' ? source : 'Contoh';
}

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
    if (missing.length || !acknowledged) { setError(missing.length ? 'Lengkapi bagian yang belum tersedia sebelum menyimpan tinjauan.' : 'Centang pernyataan bahwa kamu sudah memeriksa isian.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    if (!onSave({ ...plan, step: 6, review: { snapshot: reviewSnapshot(plan), reviewedAt: new Date().toISOString() } })) { setError('Tinjauan belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Pilihanmu tetap ada di halaman ini.'); requestAnimationFrame(() => errorRef.current?.focus()); return; }
    setError('');
    navigate(`${base}/simulasi`);
  }
  function group(title: string, route: string, children: ReactNode) { return <section className="fr-review-group"><div className="fr-group-title"><h2>{title}</h2><Link to={`${base}/${route}`} aria-label={`Ubah ${title.toLowerCase()}`}>Ubah<Arrow /></Link></div>{children}</section>; }
  /** One card of label/value rows. When every number is an example, say so once instead of tagging each row. */
  function card(items: Item[], title?: string) {
    const tags = items.map((item) => sourceTag(item.source));
    const allExample = items.length > 1 && tags.every((tag) => tag === 'Contoh');
    return <div className="fr-card">
      {(title || allExample) && <div className="fr-card-head">{title && <h3>{title}</h3>}{allExample && <span className="fr-source">Semua angka contoh</span>}</div>}
      <dl>{items.map((item, index) => <div key={item.label}><dt>{item.label}{item.hint && <small>{item.hint}</small>}</dt><dd><span>{item.value}</span>{!allExample && tags[index] && <span className="fr-source">{tags[index]}</span>}</dd></div>)}</dl>
    </div>;
  }
  function note(children: ReactNode) { return <div className="fr-card"><p>{children}</p></div>; }
  function costItem(key: keyof typeof costLabels, hint?: string): Item { return { label: costLabels[key], value: costs ? money(costs[key]) : '', hint, source: costs ? costSource(costs, key) : undefined }; }
  return <section className="fr-review-step">
    <PlanStepper plan={plan} current={6} />
    <div className="fh-heading"><h1>Periksa rencanamu, satu kali lagi.</h1><p>Lihat dulu gambaran singkatnya, lalu cek isianmu. Pilih Ubah kalau ada yang belum pas.</p></div>
    <p className="fr-review-state" role="status">{current ? 'Isianmu sudah diperiksa dan belum ada yang berubah.' : plan.review ? 'Ada isian yang berubah sejak terakhir diperiksa. Cek dan simpan lagi.' : 'Rencana ini belum kamu periksa.'}</p>
    {missing.length > 0 && <section className="fr-missing" aria-labelledby="review-missing-title"><h2 id="review-missing-title">Masih ada bagian yang perlu dilengkapi</h2><ul>{missing.map((section) => <li key={section.route}><Link to={`${base}/${section.route}`}>{section.label}<Arrow /></Link></li>)}</ul></section>}
    {sales && result && funds && <section className="fr-calculation" aria-labelledby="review-calculation-title">
      <h2 id="review-calculation-title">Gambaran singkat</h2>
      <p className="fr-lead">Hitungan sederhana dari isianmu. Ini belum hasil simulasi.</p>
      <div className="fr-calculation-grid">
        {(['low', 'high'] as const).map((key) => { const loss = result[key].profit < 0; return <section className="fr-card fr-stat" key={key}>
          <h3>{key === 'low' ? 'Saat sepi' : 'Saat ramai'}</h3>
          <p className="fr-stat-context">{key === 'low' ? sales.customersLow : sales.customersHigh} pembeli per hari</p>
          <p className={`fr-stat-result${loss ? ' is-bad' : ''}`}><span>{loss ? 'Rugi per bulan' : 'Untung per bulan'}</span><strong>{money(Math.abs(result[key].profit))}</strong></p>
          <dl><div><dt>Uang masuk</dt><dd>{money(result[key].revenue)}</dd></div><div><dt>Modal bahan/barang</dt><dd>− {money(result[key].hpp)}</dd></div><div><dt>Biaya rutin</dt><dd>− {money(result.fixed)}</dd></div></dl>
        </section>; })}
        <section className="fr-card fr-stat">
          <h3>Uang untuk mulai</h3>
          <p className="fr-stat-context">Sebelum usaha buka</p>
          <p className={`fr-stat-result${funds.remainder <= 0 ? ' is-bad' : ''}`}><span>{funds.remainder < 0 ? 'Uang masih kurang' : 'Sisa uang'}</span><strong>{money(Math.abs(funds.remainder))}</strong></p>
          <dl><div><dt>Uang disiapkan</dt><dd>{money(funds.total)}</dd></div><div><dt>Biaya sebelum buka</dt><dd>− {money(funds.investment)}</dd></div><div><dt>Cicilan per bulan</dt><dd>{money(funds.installment)}</dd></div></dl>
        </section>
      </div>
      <p className="fr-footnote">Untung atau rugi di atas belum dikurangi cicilan pinjaman dan pajak.</p>
      {funds.remainder <= 0 && <p className="fr-concern">{funds.remainder < 0 ? 'Uangmu belum cukup untuk semua biaya sebelum buka.' : 'Uangmu habis untuk biaya sebelum buka.'} Belum ada sisa untuk menjalankan usaha.</p>}
      {(result.low.profit < 0 || result.high.profit < 0) && <p className="fr-concern">{result.high.profit < 0 ? 'Saat sepi maupun ramai, usahamu masih rugi.' : 'Saat sepi, usahamu masih rugi.'} Cek lagi perkiraan penjualan dan biaya.</p>}
    </section>}
    <div className="fr-review-grid">
      {group('Identitas usaha', 'identitas', card([{ label: 'Nama usaha', value: plan.name || 'Belum diisi' }, { label: 'Jenis usaha', value: plan.category || 'Belum diisi' }]))}
      {group('Lokasi usaha', 'lokasi', <div className="fr-card"><p>{plan.location || 'Alamat belum diisi'}</p>{!plan.locationConfirmed && <p className="fr-note">Titik lokasi belum dikonfirmasi.</p>}</div>)}
      {group('Perkiraan penjualan', 'penjualan', sales ? <>
        {sales.source === 'example' && <p className="fr-example">Angka di bagian ini berawal dari contoh, termasuk jika sudah diubah. Ini bukan perkiraan jumlah pembeli di lokasimu.</p>}
        {card([
          { label: 'Rata-rata belanja per pembeli', value: money(sales.price), source: salesSource(sales, 'price') },
          { label: 'Pembeli per hari', value: `${sales.customersLow}–${sales.customersHigh} orang`, hint: 'Dari saat sepi sampai ramai', source: salesSource(sales, 'customersLow') },
          { label: 'Hari buka per bulan', value: `${sales.days} hari`, source: salesSource(sales, 'days') },
        ])}
      </> : <div className="fr-card"><p className="fr-missing-note">{plan.salesNeedsReview ? 'Lokasi berubah, jadi perkiraan penjualan perlu diisi ulang.' : 'Perkiraan penjualan belum tersimpan.'}</p></div>)}
      {group('Biaya usaha', 'biaya', costs ? <>
        {costs.source === 'example' && <p className="fr-example">Angka di bagian ini berawal dari contoh, termasuk jika sudah diubah. Ini bukan harga pasar.</p>}
        {card(investmentKeys.map((key) => costItem(key, key === 'deposit' ? 'Uang titipan ke pemilik tempat' : undefined)), 'Dibayar sekali, sebelum buka')}
        {card([{ label: 'Modal bahan/barang per pembeli', value: money(costs.hpp), hint: 'Bahan, barang, atau kemasan untuk satu pembelian', source: costSource(costs, 'hpp') }], 'Keluar setiap ada pembeli')}
        {card(fixedKeys.map((key) => costItem(key)), 'Dibayar rutin tiap bulan')}
      </> : note('Biaya usaha belum tersimpan.'))}
      {group('Modal dan pinjaman', 'modal', funding ? card([
        { label: 'Uang sendiri', value: money(funding.ownCapital) },
        { label: 'Uang pinjaman', value: funding.usesLoan ? money(funding.principal) : 'Tanpa pinjaman' },
        ...(funding.usesLoan ? [{ label: 'Bunga per tahun', value: `${funding.annualRate}%`, hint: 'Biaya tambahan karena meminjam' }, { label: 'Lama cicilan', value: `${funding.months} bulan` }] : []),
      ]) : note('Pendanaan belum tersimpan.'))}
    </div>
    <Limits title="Hal yang perlu kamu tahu">
      {sales && <p>Di simulasi, jumlah pembeli dicoba berkali-kali di antara angka sepi dan ramai; angka di sekitar tengah lebih sering muncul. Harga dan jumlah pembeli tiap bulan juga dibuat naik-turun (simpangan 5% untuk harga, 8% untuk pembeli). Satu pembeli dianggap membeli satu kali per hari.</p>}
      {funding?.usesLoan && <p>Cicilan dihitung sama besar tiap bulan (anuitas) dengan bunga tetap; bunga per bulan = bunga per tahun ÷ 12. Cicilan pertama dibayar satu bulan setelah pinjaman cair. Biaya tambahan pinjaman belum dihitung.</p>}
      <p>Untung bulanan di halaman ini belum dikurangi pajak, bunga, dan penurunan nilai peralatan; cicilan ditampilkan terpisah. Biaya sebelum buka tidak dipotong lagi dari untung bulanan. Sisa uang belum memperhitungkan stok awal, biaya pinjaman, asuransi, atau uang cadangan.</p>
      <p>Simulasi memakai isian yang sudah kamu periksa, dan isian itu tetap bisa diubah. Hasilnya hanya perkiraan, bukan jaminan usahamu layak atau akan berhasil.</p>
    </Limits>
    {missing.length > 0 ? <p className="fr-blocked" id="review-blocked">Lengkapi {missing.map((section) => section.label.toLowerCase()).join(', ')} dulu sebelum melihat perkiraan.</p>
      : !current && <label className="fr-ack" htmlFor="review-ack"><input id="review-ack" type="checkbox" checked={acknowledged} onChange={(event) => { setAcknowledged(event.target.checked); setError(''); }} /><span>Saya sudah memeriksa isian di atas, termasuk angka contoh yang dipakai.</span></label>}
    <StepActions status={error && <p className="fr-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</p>}>
      {current ? <Link className="fh-primary" to={`${base}/simulasi`}>Lihat perkiraan usahaku<Arrow /></Link>
        : <button type="button" className="fh-primary" disabled={missing.length > 0} aria-describedby={missing.length > 0 ? 'review-blocked' : undefined} onClick={save}>Simpan & lihat perkiraan<Arrow /></button>}
    </StepActions>
  </section>;
}
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
