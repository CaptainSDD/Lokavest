import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { simulateCash } from './cash-engine';
import type { Plan } from './plans';
import { savedResult } from './result-metrics';
import './plan-dashboard.css';
import './business-comparison.css';

const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 });
const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });

function months(value: number | null, horizon: number, investment: number) {
    if (investment <= 0) return 'Tidak tersedia';
    return value === null ? 'Belum dalam ' + horizon + ' bulan' : value + ' bulan';
}

type Ready = Plan & {
    sales: NonNullable<Plan['sales']>;
    costs: NonNullable<Plan['costs']>;
    funding: NonNullable<Plan['funding']>;
    cashSettings: NonNullable<Plan['cashSettings']>;
};
const isReady = (plan: Plan): plan is Ready =>
    Boolean(plan.sales && plan.costs && plan.funding && plan.cashSettings && savedResult(plan));

type Sim = ReturnType<typeof simulateCash>;
type Rows = Sim['months'];
type Side = 'a' | 'b' | null;

/** Mengukur lebar elemen supaya grafik digambar 1:1 dan teksnya tetap tajam di semua ukuran layar. */
function useWidth<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    const [width, setWidth] = useState(720);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        setWidth(el.clientWidth || 720);
        const observer = new ResizeObserver((entries) => { const w = entries[0]?.contentRect.width; if (w) setWidth(Math.round(w)); });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return [ref, width] as const;
}

const pickRow = (rows: Rows, month: number) => rows[month] ?? rows[rows.length - 1] ?? { month, p10: 0, p50: 0, p90: 0 };
function better(a: number | null, b: number | null, lowerWins: boolean): Side {
    if (a === null || b === null || a === b) return null;
    return (a < b) === lowerWins ? 'a' : 'b';
}

/** Saldo kas moderat (P50) kedua usaha dengan pita P10 sampai P90 dan penggeser bulan. */
function CompareChart({ a, b, nameA, nameB }: { a: Rows; b: Rows; nameA: string; nameB: string }) {
    const [box, width] = useWidth<HTMLDivElement>();
    const horizon = Math.max(a.length, b.length) - 1;
    const [picked, setPicked] = useState<number | null>(null);
    const month = Math.min(picked ?? horizon, horizon);
    const W = Math.max(280, width), H = W < 480 ? 240 : 300;
    const L = 52, R = 12, T = 12, B = 28;
    const all = [...a, ...b];
    const max = Math.max(0, ...all.map((m) => m.p90));
    const min = Math.min(0, ...all.map((m) => m.p10));
    const span = max - min || 1;
    const x = (m: number) => L + (m / (horizon || 1)) * (W - L - R);
    const y = (v: number) => T + (1 - (v - min) / span) * (H - T - B);
    const line = (rows: Rows) => rows.map((m, i) => (i ? 'L' : 'M') + x(m.month).toFixed(1) + ' ' + y(m.p50).toFixed(1)).join(' ');
    const band = (rows: Rows) => rows.map((m, i) => (i ? 'L' : 'M') + x(m.month).toFixed(1) + ' ' + y(m.p90).toFixed(1)).join(' ')
        + ' ' + [...rows].reverse().map((m) => 'L' + x(m.month).toFixed(1) + ' ' + y(m.p10).toFixed(1)).join(' ') + ' Z';
    const yTicks = [0, 1, 2, 3].map((i) => min + (span * i) / 3);
    const xTicks = Array.from(new Set([0, Math.round(horizon / 2), horizon]));
    const pa = pickRow(a, month), pb = pickRow(b, month);
    return <div className="bc-chart">
        <ul className="bc-legend" aria-label="Keterangan grafik">
            <li><i className="bc-swatch is-a" />{nameA}</li>
            <li><i className="bc-swatch is-b" />{nameB}</li>
            <li><i className="bc-swatch is-band" />Rentang P10 sampai P90</li>
        </ul>
        <div ref={box} className="bc-plot">
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Grafik saldo kas moderat ${nameA} dan ${nameB} selama ${horizon} bulan. Angka per bulan tersedia pada penggeser dan tabel di bawah.`}>
                {yTicks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="bc-grid" /><text x={L - 10} y={y(v) + 4} textAnchor="end" className="bc-axis">{compact.format(v)}</text></g>)}
                <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} className="bc-zero" />
                {xTicks.map((m, i) => <text key={m} x={x(m)} y={H - 8} textAnchor={i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'} className="bc-axis">B{m}</text>)}
                <path d={band(a)} className="bc-band is-a" />
                <path d={band(b)} className="bc-band is-b" />
                <path d={line(a)} className="bc-line is-a" />
                <path d={line(b)} className="bc-line is-b" />
                <line x1={x(month)} x2={x(month)} y1={T} y2={H - B} className="bc-cursor" />
                <circle cx={x(month)} cy={y(pa.p50)} r="5" className="bc-dot-a" />
                <circle cx={x(month)} cy={y(pb.p50)} r="5" className="bc-dot-b" />
            </svg>
        </div>
        <div className="bc-scrub">
            <label htmlFor="bc-month">Lihat bulan <strong>{month === 0 ? '0 (kas awal)' : month}</strong></label>
            <input id="bc-month" type="range" min={0} max={horizon} step={1} value={month} onChange={(event) => setPicked(Number(event.target.value))} />
        </div>
        <dl className="bc-readout" aria-live="polite" aria-atomic="true">
            <div><dt><i className="bc-swatch is-a" />{nameA}</dt><dd>{rupiah.format(pa.p50)}</dd><dd className="bc-range">Rentang {rupiah.format(pa.p10)} sampai {rupiah.format(pa.p90)}</dd></div>
            <div><dt><i className="bc-swatch is-b" />{nameB}</dt><dd>{rupiah.format(pb.p50)}</dd><dd className="bc-range">Rentang {rupiah.format(pb.p10)} sampai {rupiah.format(pb.p90)}</dd></div>
        </dl>
    </div>;
}

function PairBars({ label, a, b, format, nameA, nameB, scale }: { label: string; a: number; b: number; format: (v: number) => string; nameA: string; nameB: string; scale?: number }) {
    const top = scale ?? (Math.max(a, b, 0) || 1);
    const width = (v: number) => Math.max(0, Math.min(100, (v / top) * 100)) + '%';
    return <div className="bc-pair">
        <h3>{label}</h3>
        <div className="bc-bar-row"><span className="bc-bar-name" title={nameA}>{nameA}</span><div className="bc-bar-track"><div className="bc-bar is-a" style={{ width: width(a) }} /></div><strong>{format(a)}</strong></div>
        <div className="bc-bar-row"><span className="bc-bar-name" title={nameB}>{nameB}</span><div className="bc-bar-track"><div className="bc-bar is-b" style={{ width: width(b) }} /></div><strong>{format(b)}</strong></div>
    </div>;
}

function InvestmentBreakdown({ plan }: { plan: Ready }) {
    const parts = [
        { name: 'Peralatan', value: plan.costs.equipment, cls: 'is-1' },
        { name: 'Renovasi', value: plan.costs.renovation, cls: 'is-2' },
        { name: 'Deposit sewa', value: plan.costs.deposit, cls: 'is-3' },
    ];
    const total = parts.reduce((sum, part) => sum + part.value, 0) || 1;
    return <div className="bc-invest">
        <h3>{plan.name}</h3>
        <div className="bc-stack" role="img" aria-label={`Rincian investasi awal ${plan.name}: ` + parts.map((p) => `${p.name} ${rupiah.format(p.value)}`).join(', ')}>
            {parts.map((part) => <span key={part.name} className={'bc-seg ' + part.cls} style={{ width: (part.value / total) * 100 + '%' }} />)}
        </div>
        <dl>{parts.map((part) => <div key={part.name}><dt><i className={'bc-dot ' + part.cls} />{part.name}</dt><dd>{rupiah.format(part.value)}</dd></div>)}</dl>
    </div>;
}

function PlanCard({ tone, plan, result, payback, fastest }: { tone: 'a' | 'b'; plan: Ready; result: Sim; payback: number | null; fastest: boolean }) {
    const end = result.months[result.months.length - 1]?.p50 ?? 0;
    return <article className={'bc-card is-' + tone}>
        <div className="bc-card-top">
            <span className="bc-tag"><i className={'bc-pip is-' + tone} />{tone === 'a' ? 'Usaha A' : 'Usaha B'}</span>
            {fastest && <span className="bc-badge">Lebih cepat balik modal</span>}
        </div>
        <h2>{plan.name}</h2>
        <p className="bc-meta">{plan.category}</p>
        <p className="bc-meta bc-place" title={plan.location}>{plan.location || 'Lokasi belum diisi'}</p>
        <div className="bc-big"><span>Balik modal (moderat)</span><strong>{months(payback, result.months.length - 1, result.investment)}</strong></div>
        <dl className="bc-list">
            <div><dt>Peluang kas habis</dt><dd>{percent.format(result.depletedProbability)}</dd></div>
            <div><dt>Investasi awal</dt><dd>{rupiah.format(result.investment)}</dd></div>
            <div><dt>Saldo kas akhir (moderat)</dt><dd>{rupiah.format(end)}</dd></div>
        </dl>
    </article>;
}

/** Bandingkan dua usaha: tiap rencana memakai asumsi tersimpannya sendiri. */
export function BusinessComparison({ plans, preferredId }: { plans: Plan[]; preferredId: string | null }) {
    const candidates = useMemo(() => plans.filter(isReady), [plans]);
    const [firstId, setFirstId] = useState(preferredId ?? '');
    const [secondId, setSecondId] = useState('');
    const first = candidates.find((plan) => plan.id === firstId) ?? candidates[0];
    const alternatives = candidates.filter((plan) => plan.id !== first?.id);
    const second = alternatives.find((plan) => plan.id === secondId) ?? alternatives[0];

    const values = useMemo(() => {
        if (!first || !second) return null;
        // Lama simulasi dan seed dari Usaha A dipakai untuk keduanya agar adil.
        const settings = { ...first.cashSettings, salesChange: 0 };
        const run = (plan: Ready) => simulateCash({ sales: plan.sales, costs: plan.costs, funding: plan.funding }, settings);
        return { a: run(first), b: run(second), horizon: settings.months };
    }, [first, second]);

    const blocked = values !== null && (values.a.issues.length > 0 || values.b.issues.length > 0);
    const aPayback = values && values.a.investment > 0 ? values.a.medianPayback : null;
    const bPayback = values && values.b.investment > 0 ? values.b.medianPayback : null;
    const gap = aPayback != null && bPayback != null ? Math.abs(aPayback - bPayback) : null;
    const winner = aPayback != null && bPayback != null && gap !== null && gap >= 2 ? (aPayback < bPayback ? first : second) : null;
    const lowerRisk = values && values.a.depletedProbability !== values.b.depletedProbability
        ? (values.a.depletedProbability < values.b.depletedProbability ? first : second) : null;
    const endCash = (r: Sim) => r.months[r.months.length - 1]?.p50 ?? 0;
    const mark = (side: Side, me: 'a' | 'b') => side === me ? <span className="bc-check" aria-hidden="true"> ✓</span> : null;
    const row = (label: string, a: string, b: string, best: Side = null) => <tr key={label}>
        <th scope="row">{label}</th>
        <td className={best === 'a' ? 'is-best' : undefined}>{a}{mark(best, 'a')}{best === 'a' && <span className="fhd-sr-only"> (lebih baik)</span>}</td>
        <td className={best === 'b' ? 'is-best' : undefined}>{b}{mark(best, 'b')}{best === 'b' && <span className="fhd-sr-only"> (lebih baik)</span>}</td>
    </tr>;

    return <section className="fhd bc" aria-labelledby="compare-business-title">
        <div className="fh-heading"><h1 id="compare-business-title">Bandingkan dua usaha</h1><p>Pilih dua rencana tersimulasi. Kategori dan lokasinya boleh berbeda.</p></div>
        {candidates.length < 2 ? <p>Simpan hasil simulasi untuk minimal dua rencana agar bisa dibandingkan. <Link to="/beranda/rencana">Buka daftar rencana</Link></p> : first && second && <>
            <div className="bc-pickers">
                <label>Usaha A<select value={first.id} onChange={(event) => { setFirstId(event.target.value); setSecondId(''); }}>
                    {candidates.map((plan) => <option value={plan.id} key={plan.id}>{plan.name}</option>)}
                </select></label>
                <label>Usaha B<select value={second.id} onChange={(event) => setSecondId(event.target.value)}>
                    {alternatives.map((plan) => <option value={plan.id} key={plan.id}>{plan.name}</option>)}
                </select></label>
            </div>
            {blocked && <p role="alert">Salah satu rencana punya asumsi yang perlu diperiksa ulang sebelum bisa dibandingkan. Buka rencananya dan periksa tinjauan asumsi.</p>}
            {values && !blocked && <>
                <div className={'bc-verdict' + (winner ? (winner.id === first.id ? ' is-a' : ' is-b') : '')} role="status">
                    <p className="bc-verdict-title">{winner ? `${winner.name} lebih cepat balik modal` : aPayback == null || bPayback == null ? 'Selisih balik modal belum bisa diukur' : 'Kedua usaha setara dalam ketidakpastian'}</p>
                    <p className="bc-verdict-text">{winner && gap !== null ? `Selisih ${gap} bulan pada skenario moderat (P50).` : 'Selisih balik modal P50 kurang dari 2 bulan atau belum tercapai dalam horizon simulasi.'}
                        {lowerRisk ? ` Peluang kas habis lebih rendah pada ${lowerRisk.name}.` : ''}</p>
                </div>

                <div className="bc-cards">
                    <PlanCard tone="a" plan={first} result={values.a} payback={aPayback} fastest={winner?.id === first.id} />
                    <PlanCard tone="b" plan={second} result={values.b} payback={bPayback} fastest={winner?.id === second.id} />
                </div>

                <section className="bc-section" aria-labelledby="bc-cash-title">
                    <div><h2 id="bc-cash-title">Saldo kas selama {values.horizon} bulan</h2>
                        <p className="bc-note">Garis adalah skenario moderat (median). Pita adalah rentang P10 sampai P90. B0 adalah kondisi setelah investasi awal.</p></div>
                    <CompareChart a={values.a.months} b={values.b.months} nameA={first.name} nameB={second.name} />
                </section>

                <section className="bc-section" aria-labelledby="bc-visual-title">
                    <h2 id="bc-visual-title">Perbandingan ringkas</h2>
                    <div className="bc-pairs">
                        <PairBars label="Investasi awal" a={values.a.investment} b={values.b.investment} format={(v) => rupiah.format(v)} nameA={first.name} nameB={second.name} />
                        <PairBars label="Saldo kas akhir (moderat)" a={endCash(values.a)} b={endCash(values.b)} format={(v) => rupiah.format(v)} nameA={first.name} nameB={second.name} />
                        <PairBars label="Peluang kas habis" a={values.a.depletedProbability} b={values.b.depletedProbability} format={(v) => percent.format(v)} nameA={first.name} nameB={second.name} scale={1} />
                    </div>
                </section>

                <section className="bc-section" aria-labelledby="bc-invest-title">
                    <h2 id="bc-invest-title">Rincian investasi awal</h2>
                    <div className="bc-invests"><InvestmentBreakdown plan={first} /><InvestmentBreakdown plan={second} /></div>
                </section>

                <section className="bc-section" aria-labelledby="bc-table-title">
                    <div><h2 id="bc-table-title">Tabel perbandingan lengkap</h2>
                        <p className="bc-note">Kedua simulasi memakai asumsi tersimpan masing-masing rencana, dengan lama simulasi dan seed dari Usaha A. Tanda ✓ menandai nilai yang lebih baik.</p></div>
                    <div className="bc-table-wrap">
                        <table className="fhd-table bc-table">
                            <caption className="fhd-sr-only">Perbandingan hasil simulasi dua usaha</caption>
                            <thead><tr><th scope="col">Metrik</th><th scope="col">{first.name}</th><th scope="col">{second.name}</th></tr></thead>
                            <tbody>
                                {row('Kategori', first.category, second.category)}
                                {row('Lokasi', first.location, second.location)}
                                {row('Skor lokasi', first.signal ? String(first.signal.score) : 'Tanpa data lokasi', second.signal ? String(second.signal.score) : 'Tanpa data lokasi')}
                                {row('Harga per transaksi', rupiah.format(first.sales.price), rupiah.format(second.sales.price))}
                                {row('Pelanggan per hari', first.sales.customersLow + '–' + first.sales.customersHigh, second.sales.customersLow + '–' + second.sales.customersHigh)}
                                {row('Investasi awal', rupiah.format(values.a.investment), rupiah.format(values.b.investment))}
                                {row('Balik modal konservatif', months(values.a.payback.conservative, values.horizon, values.a.investment), months(values.b.payback.conservative, values.horizon, values.b.investment), better(values.a.payback.conservative, values.b.payback.conservative, true))}
                                {row('Balik modal moderat', months(aPayback, values.horizon, values.a.investment), months(bPayback, values.horizon, values.b.investment), better(aPayback, bPayback, true))}
                                {row('Balik modal optimistis', months(values.a.payback.optimistic, values.horizon, values.a.investment), months(values.b.payback.optimistic, values.horizon, values.b.investment), better(values.a.payback.optimistic, values.b.payback.optimistic, true))}
                                {row('Peluang kas habis', percent.format(values.a.depletedProbability), percent.format(values.b.depletedProbability), better(values.a.depletedProbability, values.b.depletedProbability, true))}
                                {row('Saldo kas akhir (moderat)', rupiah.format(endCash(values.a)), rupiah.format(endCash(values.b)), better(endCash(values.a), endCash(values.b), false))}
                            </tbody>
                        </table>
                    </div>
                </section>
                <p className="bc-note">Hasil ini adalah estimasi berdasarkan asumsi. Periksa kondisi usaha dan lokasinya sebelum menentukan pilihan.</p>
            </>}
        </>}
    </section>;
}