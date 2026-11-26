import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { buildFinanceNarrative, type FinanceNarrative, type MonthPercentiles } from '@framing/scoring';
import { fetchFinanceNarrative } from '../../lib/api';
import { useIdToken } from '../auth/useIdToken';
import { buildFinanceInput, categoryLabel, juta, rupiah } from './finance-plan';
import { financeReportHtml, printFinanceReport } from './finance-report';
import { analyse, applyAdjust, chartGeometry, compareLocations, NO_ADJUST, paybackText, toSummary, type Adjust, type Analysis } from './finance-view';
import type { Plan } from './plans';
import './finance-results.css';

const base = '/beranda/rencana';
type Props = { plan: Plan; plans: Plan[]; mode: 'hasil' | 'bandingkan'; onSave: (plan: Plan) => boolean };

export default function ResultsView({ plan, plans, mode, onSave }: Props) {
  const built = useMemo(() => buildFinanceInput(plan), [plan]);
  if (!built.input || built.errors.length > 0) {
    return <section className="fr-page"><Link className="fh-back" to={`${base}/${plan.id}/tinjau`}>Kembali ke tinjau asumsi</Link><h1>Simulasi belum bisa dijalankan</h1>{built.errors.map((e) => <p key={e}>{e}</p>)}<Link className="fh-primary" to={`${base}/${plan.id}/tinjau`}>Tinjau asumsi</Link></section>;
  }
  return mode === 'bandingkan' ? <CompareView plan={plan} plans={plans} onSave={onSave} /> : <Results plan={plan} />;
}

function Results({ plan }: { plan: Plan }) {
  const built = buildFinanceInput(plan);
  const baseInput = built.input!;
  const [adj, setAdj] = useState<Adjust>(NO_ADJUST);
  const input = useMemo(() => applyAdjust(baseInput, adj), [baseInput, adj]);
  const a = useMemo(() => analyse(input), [input]);
  const h = a.result.horizonMonths;
  const changed = adj.sales !== 1 || adj.price !== 1 || adj.fixed !== 1;
  const summary = useMemo(() => toSummary(plan, input, a), [plan, input, a]);
  const key = JSON.stringify(summary);
  const [explained, setExplained] = useState<{ key: string; narrative: FinanceNarrative } | null>(null);
  const [loading, setLoading] = useState(false);
  const [printError, setPrintError] = useState(false);
  const idToken = useIdToken();
  const narrative = explained?.key === key ? explained.narrative : null;

  async function explain() {
    setLoading(true);
    let result: FinanceNarrative;
    try {
      result = idToken ? await fetchFinanceNarrative(idToken, summary) : buildFinanceNarrative(summary);
    } catch {
      result = buildFinanceNarrative(summary);
    }
    setExplained({ key, narrative: result });
    setLoading(false);
  }
  function print() {
    const text = narrative ?? buildFinanceNarrative(summary);
    setPrintError(!printFinanceReport(financeReportHtml(plan, input, a, summary, text)));
  }

  return <section className="fr-page">
    <Link className="fh-back" to={base}>Rencana usaha</Link>
    <div className="fh-detail-heading"><span className="fh-badge">Sudah disimulasikan</span><h1>{plan.name}</h1><p className="fh-location">{plan.businessType ? categoryLabel(plan.businessType) : plan.category} · {plan.location}</p></div>
    {!plan.signal && <p className="fs-example">Tanpa data lokasi: pelanggan berasal dari isianmu, bukan dari analisis fasilitas sekitar.</p>}
    {plan.signal && plan.signal.confidence < 60 && <p className="fs-example">Data lokasi terbatas (keyakinan {Math.round(plan.signal.confidence)}/100), jadi rentang pelanggan dan band grafik sengaja dibuat lebih lebar.</p>}
    <p className="fh-notice">Ini skenario berdasarkan asumsimu, bukan jaminan. {a.result.runs.toLocaleString('id-ID')} skenario acak dijalankan dengan benih tetap, jadi hasilnya sama setiap dibuka.</p>

    <Metrics a={a} input={input} />

    <section className="fr-card" aria-labelledby="chart-title">
      <h2 id="chart-title">Proyeksi kas {h} bulan</h2>
      <Chart months={a.result.months} openingCash={a.result.openingCash} />
      <p className="fh-caption">Garis tebal = moderat (P50). Area = dari konservatif (P10) sampai optimistis (P90). Garis putus-putus = kas nol; area di bawahnya berarti kas habis.</p>
      <Sliders adj={adj} setAdj={setAdj} input={baseInput} changed={changed} />
      <details className="fr-table"><summary>Lihat angka per bulan</summary><table><thead><tr><th scope="col">Bulan</th><th scope="col">Konservatif</th><th scope="col">Moderat</th><th scope="col">Optimistis</th></tr></thead><tbody>{a.result.months.map((m) => <tr key={m.month}><th scope="row">{m.month}</th><td>{rupiah(m.p10)}</td><td>{rupiah(m.p50)}</td><td>{rupiah(m.p90)}</td></tr>)}</tbody></table></details>
    </section>

    <section className="fr-card" aria-labelledby="stress-title"><h2 id="stress-title">Uji tekanan</h2>
      <table className="fr-compact"><thead><tr><th scope="col">Kondisi</th><th scope="col">Balik modal (moderat)</th><th scope="col">Peluang kas habis</th></tr></thead><tbody>
        <tr><th scope="row">Rencanamu{changed ? ' (dengan geseran slider)' : ''}</th><td>{paybackText(a.result.payback.moderate, h)}</td><td>{Math.round(a.result.cashOutProbability * 100)}%</td></tr>
        {a.stress.map((s) => <tr key={s.id}><th scope="row">{s.label}</th><td>{paybackText(s.result.payback.moderate, h)}</td><td>{Math.round(s.result.cashOutProbability * 100)}%</td></tr>)}</tbody></table>
      <h3>Apa yang paling menggeser balik modal?</h3>
      <ul className="fr-bars">{a.bars.map((b) => <li key={b.id}><span>{b.label} ±20%</span><span>{paybackText(b.better, h)} ↔ {paybackText(b.worse, h)}</span></li>)}</ul>
      <p className="fh-caption">Sensitivitas memakai jalur tengah tanpa keacakan: hanya satu variabel diubah 20% setiap kali.</p></section>

    <section className="fr-card" aria-labelledby="explain-title"><h2 id="explain-title">Penjelasan hasil</h2>
      {narrative ? <div aria-live="polite"><h3>{narrative.headline}</h3><p>{narrative.summary}</p><h4>Risiko</h4><ul>{narrative.risks.map((r) => <li key={r}>{r}</li>)}</ul><h4>Langkah berikutnya</h4><ul>{narrative.nextSteps.map((r) => <li key={r}>{r}</li>)}</ul>
        <p className="fh-caption">{narrative.generatedBy === 'ai' ? 'Dijelaskan model bahasa; semua angka berasal dari mesin simulasi dan sudah diperiksa.' : 'Penjelasan dari template, bukan model bahasa. Semua angka berasal dari mesin simulasi.'}</p></div>
        : <p>{explained ? 'Angkanya berubah sejak penjelasan terakhir. Minta penjelasan baru.' : 'Dapatkan penjelasan dalam bahasa sederhana dari angka di atas.'}</p>}
      <button className="fh-secondary" type="button" onClick={() => void explain()} disabled={loading} aria-busy={loading}>{loading ? 'Menjelaskan…' : narrative ? 'Jelaskan ulang' : 'Jelaskan hasil ini'}</button></section>

    <div className="fs-actions">
      <button className="fh-primary" type="button" onClick={print}>Unduh ringkasan PDF</button>
      {printError && <p className="fs-error" role="alert">Browser memblokir jendela PDF. Izinkan pop-up untuk situs ini lalu coba lagi.</p>}
      <Link className="fh-secondary" to={`${base}/${plan.id}/bandingkan`}>Bandingkan dengan lokasi lain</Link>
      <Link className="fh-secondary" to={`${base}/${plan.id}/tinjau`}>Ubah asumsi</Link></div>
    <p className="fh-caption">Hasil estimatif dan tidak menggantikan survei lapangan, konsultasi profesional, atau perizinan usaha.</p>
  </section>;
}

function Metrics({ a, input }: { a: Analysis; input: ReturnType<typeof applyAdjust> }) {
  const r = a.result;
  const h = r.horizonMonths;
  const median = (input.customersLow + input.customersHigh) / 2;
  return <section className="fr-metrics" aria-label="Ringkasan hasil"><dl>
    <div><dt>Modal awal</dt><dd>{rupiah(input.initialInvestment)}</dd><small>kas awal setelah investasi {juta(r.openingCash)}</small></div>
    <div><dt>Balik modal</dt><dd>{paybackText(r.payback.moderate, h)}</dd><small>konservatif: {paybackText(r.payback.conservative, h)} · optimistis: {paybackText(r.payback.optimistic, h)}</small></div>
    <div><dt>Peluang kas habis</dt><dd>{Math.round(r.cashOutProbability * 100)}%</dd><small>dari {r.runs.toLocaleString('id-ID')} skenario dalam {h} bulan</small></div>
    <div><dt>Titik impas</dt><dd>{r.breakEvenCustomersPerDay.toFixed(1)} pelanggan/hari</dd><small>perkiraan tengahmu {median.toFixed(1)}; {median >= r.breakEvenCustomersPerDay ? 'di atas titik impas' : 'di bawah titik impas, usaha rugi pada hari biasa'}</small></div>
    {r.monthlyInstallment > 0 && <div><dt>Angsuran</dt><dd>{rupiah(r.monthlyInstallment)}/bulan</dd><small>total bunga {juta(r.totalInterest)}</small></div>}
  </dl>
    <p className="fh-caption">Titik impas operasional adalah saat omzet menutup biaya bulanan. Balik modal adalah saat laba operasi terkumpul menutup investasi awal. Keduanya berbeda.</p></section>;
}

function Chart({ months, openingCash }: { months: MonthPercentiles[]; openingCash: number }) {
  const g = chartGeometry(months, openingCash, 640, 300);
  const last = months[months.length - 1]!;
  const label = `Saldo kas ${months.length} bulan. Di bulan terakhir: konservatif ${juta(last.p10)}, moderat ${juta(last.p50)}, optimistis ${juta(last.p90)}. Angka per bulan tersedia di tabel di bawah.`;
  return <svg className="fr-chart" viewBox="0 0 640 300" role="img" aria-label={label}>
    {g.ticks.map((t) => <g key={t.label}><line x1={g.plot.left} x2={g.plot.right} y1={t.y} y2={t.y} className="fr-grid" /><text x={g.plot.left - 6} y={t.y + 4} textAnchor="end" className="fr-axis">{t.label}</text></g>)}
    <line x1={g.plot.left} x2={g.plot.right} y1={g.zeroY} y2={g.zeroY} className="fr-zero" />
    <path d={g.band} className="fr-band" /><path d={g.median} className="fr-median" />
    {g.xTicks.map((t) => <text key={t.label} x={t.x} y={g.plot.bottom + 16} textAnchor="middle" className="fr-axis">{t.label}</text>)}
  </svg>;
}

function Sliders({ adj, setAdj, input, changed }: { adj: Adjust; setAdj: (a: Adjust) => void; input: { customersLow: number; customersHigh: number; price: number; fixedMonthly: number }; changed: boolean }) {
  const row = (id: keyof Adjust, label: string, min: number, max: number, show: string) => <div className="fr-slider"><label htmlFor={`adj-${id}`}>{label}<strong>{show}</strong></label>
    <input id={`adj-${id}`} type="range" min={min} max={max} step={5} value={Math.round(adj[id] * 100)} onChange={(e) => setAdj({ ...adj, [id]: Number(e.target.value) / 100 })} aria-valuetext={`${Math.round(adj[id] * 100)} persen dari rencana`} /></div>;
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return <div className="fr-sliders"><h3>Coba ubah asumsi</h3><p className="fh-caption">Geser, grafik langsung berubah. Ini hanya percobaan dan tidak mengubah rencanamu.</p>
    {row('sales', 'Pelanggan per hari', 50, 150, `${Math.round(input.customersLow * adj.sales)}–${Math.round(input.customersHigh * adj.sales)} (${pct(adj.sales)})`)}
    {row('price', 'Harga per transaksi', 70, 130, `${rupiah(input.price * adj.price)} (${pct(adj.price)})`)}
    {row('fixed', 'Biaya tetap', 50, 150, `${rupiah(input.fixedMonthly * adj.fixed)}/bln (${pct(adj.fixed)})`)}
    {changed && <button type="button" className="fh-secondary" onClick={() => setAdj(NO_ADJUST)}>Kembalikan ke rencana</button>}</div>;
}

function CompareView({ plan, plans, onSave }: { plan: Plan; plans: Plan[]; onSave: (plan: Plan) => boolean }) {
  const navigate = useNavigate();
  const candidates = plans.filter((p) => p.id !== plan.id && !p.example && buildFinanceInput(p).input && buildFinanceInput(p).errors.length === 0);
  const [otherId, setOtherId] = useState(candidates[0]?.id ?? '');
  const other = candidates.find((p) => p.id === otherId);
  const aInput = buildFinanceInput(plan).input!;
  const A = useMemo(() => analyse(aInput), [aInput]);
  const B = useMemo(() => (other ? analyse(buildFinanceInput(other).input!) : null), [other]);
  function duplicate() {
    const copy: Plan = { ...plan, id: crypto.randomUUID(), name: `${plan.name} — lokasi lain`, status: 'draft', step: 2, locationConfirmed: false, coordinates: undefined, location: '', signal: undefined, seed: undefined };
    if (onSave(copy)) navigate(`${base}/${copy.id}/lokasi`, { state: { notice: 'Salinan dibuat dengan biaya dan modal yang sama. Pilih lokasi lain, lalu jalankan simulasi untuk membandingkan.' } });
  }
  const verdict = B ? compareLocations(A.result, B.result) : null;
  const col = (p: Plan, x: Analysis, tag: string) => { const r = x.result; const h = r.horizonMonths; return <div className="fr-col"><h3>{tag}: {p.name}</h3><p className="fh-location">{p.location}</p>
    <dl><div><dt>Skor lokasi</dt><dd>{p.signal ? `${p.signal.score} (${p.signal.scoreRange[0]}–${p.signal.scoreRange[1]})` : 'tanpa data lokasi'}</dd></div>
      <div><dt>Pelanggan per hari</dt><dd>{p.sales?.customersLow}–{p.sales?.customersHigh}</dd></div>
      <div><dt>Balik modal konservatif</dt><dd>{paybackText(r.payback.conservative, h)}</dd></div><div><dt>Balik modal moderat</dt><dd>{paybackText(r.payback.moderate, h)}</dd></div><div><dt>Balik modal optimistis</dt><dd>{paybackText(r.payback.optimistic, h)}</dd></div>
      <div><dt>Peluang kas habis</dt><dd>{Math.round(r.cashOutProbability * 100)}%</dd></div></dl></div>; };
  return <section className="fr-page"><Link className="fh-back" to={`${base}/${plan.id}/hasil`}>Kembali ke hasil</Link>
    <h1>Bandingkan lokasi</h1><p>Dua rencana dibandingkan dari sisi balik modal. Pastikan asumsi biaya keduanya setara agar yang berbeda hanya lokasinya.</p>
    {candidates.length === 0 ? <div><p className="fh-notice">Belum ada rencana lain yang selesai disimulasikan.</p><button className="fh-primary" type="button" onClick={duplicate}>Salin rencana ini untuk lokasi lain</button></div> : <>
      <label className="fr-pick">Bandingkan dengan<select value={otherId} onChange={(e) => setOtherId(e.target.value)}>{candidates.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.location}</option>)}</select></label>
      {B && other && verdict && <>
        <div className="fr-compare">{col(plan, A, 'A')}{col(other, B, 'B')}</div>
        <p className={`fr-verdict is-${verdict.winner}`} role="status"><strong>{verdict.winner === 'tie' ? 'Setara.' : verdict.winner === 'a' ? `Lokasi A lebih cepat balik modal.` : `Lokasi B lebih cepat balik modal.`}</strong> {verdict.reason}</p>
        {plan.businessType !== other.businessType && <p className="fs-example">Jenis usaha berbeda ({plan.category} dan {other.category}); perbandingan ini kurang adil.</p>}
        {Math.abs(aInput.fixedMonthly - buildFinanceInput(other).input!.fixedMonthly) > 0 || Math.abs(aInput.initialInvestment - buildFinanceInput(other).input!.initialInvestment) > 0 ? <p className="fs-example">Biaya kedua rencana berbeda, jadi selisih balik modal bukan hanya karena lokasi.</p> : null}</>}
      <button className="fh-secondary" type="button" onClick={duplicate}>Salin rencana ini untuk lokasi lain</button></>}
  </section>;
}
