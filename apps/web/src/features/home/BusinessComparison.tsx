import { lazy, Suspense, useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CASH_SEED, simulateCash } from './cash-engine';
import type { Plan } from './plans';
import type { FundingAssumptions } from './funding';
import { savedResult } from './result-metrics';
import './plan-dashboard.css';
import './business-comparison.css';
import { Select } from '../../components/Select';

const ComparisonMap = lazy(() => import('./ComparisonMap'));

const percentFormat = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 });
const rupiahFormat = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const compactFormat = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });

/** Satu tanda minus (U+2212) di seluruh halaman. */
const minus = (text: string) => text.replace('-', '−');
const rupiah = (value: number) => minus(rupiahFormat.format(value));
const compact = (value: number) => minus(compactFormat.format(value));
/** Rupiah ringkas ("Rp 290,7 jt") untuk kolom sempit; angka penuh ada di tabel lengkap. */
const shortRupiah = (value: number) => (value < 0 ? '−' : '') + 'Rp ' + compactFormat.format(Math.abs(value));

/** Selisih balik modal di bawah ini dianggap setara: simulasi tidak cukup presisi untuk memisahkannya. */
const PAYBACK_TIE_MONTHS = 2;
/** Selisih uang di bawah 10% dari yang lebih besar dianggap setara. */
const MONEY_TIE = 0.1;
/** Peluang di bawah 1 dari 100 tidak ditampilkan sebagai 0%: simulasi tidak bisa menjamin "tidak pernah". */
const RISK_FLOOR = 0.01;
/**
 * Selisih risiko dianggap setara (derau simulasi) bila di bawah 2 poin persen, atau di bawah 20% dari yang
 * lebih tinggi selama selisihnya tetap di bawah 5 poin (10% vs 12% setara; 87% vs 100% tidak).
 */
const RISK_TIE_POINTS = 0.02;
const RISK_TIE_SHARE = 0.2;
const RISK_TIE_SHARE_CAP = 0.05;
/** Mulai 10 dari 100 kemungkinan, risiko uang habis ditandai tinggi. */
export const RISK_HIGH = 0.1;
/**
 * Perbandingan selalu 12 bulan dengan skenario acak yang sama untuk kedua rencana, apa pun urutannya,
 * supaya menukar A dan B tidak mengubah hasil. Pengaturan simulasi milik tiap rencana tidak dipakai di sini.
 */
export const COMPARE_SETTINGS = { months: 12, salesChange: 0, seed: CASH_SEED } as const;

export const riskText = (p: number) => (p < RISK_FLOOR ? '<1%' : percentFormat.format(p));

/** Sisa pokok pinjaman anuitas setelah `month` cicilan (cicilan mulai bulan 1, sama dengan mesin keuangan). */
export function loanBalance(funding: FundingAssumptions, month: number) {
    if (!funding.usesLoan || funding.principal <= 0 || funding.months <= 0) return 0;
    const paid = Math.min(Math.max(0, month), funding.months);
    if (paid >= funding.months) return 0;
    const r = funding.annualRate / 100 / 12;
    if (r === 0) return funding.principal * (1 - paid / funding.months);
    const growth = (1 + r) ** paid;
    const installment = (funding.principal * r) / (1 - (1 + r) ** -funding.months);
    return Math.max(0, funding.principal * growth - installment * (growth - 1) / r);
}

/** Jarak garis lurus (haversine) dalam km. */
function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function months(value: number | null, horizon: number, investment: number) {
    if (investment <= 0) return 'Tidak tersedia';
    return value === null ? 'Belum dalam ' + horizon + ' bulan' : 'Bulan ke-' + value;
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
type Side = 'a' | 'b';
/** Hasil satu baris perbandingan: sisi yang lebih baik, "setara", atau tidak bisa dibandingkan. */
type Best = Side | 'tie' | null;
const planPath = (plan: Plan, step: 'simulasi' | 'tinjau' | 'lokasi') => `/beranda/rencana/${plan.id}/${step}`;
const otherSide = (side: Side): Side => (side === 'a' ? 'b' : 'a');

/** Balik modal yang tidak tercapai dihitung lebih lambat dari horizon, bukan "tidak terukur". */
function paybackRank(payback: number | null, horizon: number) {
    return payback ?? horizon + 1;
}

/** Aturan setara yang sama untuk putusan dan untuk tanda centang di tabel. */
export const compareRules = {
    payback(a: number | null, b: number | null, horizon: number): Best {
        if (a === null && b === null) return null;
        const ra = paybackRank(a, horizon), rb = paybackRank(b, horizon);
        if (Math.abs(ra - rb) < PAYBACK_TIE_MONTHS) return 'tie';
        return ra < rb ? 'a' : 'b';
    },
    risk(a: number, b: number): Best {
        if (a < RISK_FLOOR && b < RISK_FLOOR) return 'tie';
        const gap = Math.abs(a - b);
        if (gap < RISK_TIE_POINTS || (gap < RISK_TIE_SHARE_CAP && gap <= Math.max(a, b) * RISK_TIE_SHARE)) return 'tie';
        return a < b ? 'a' : 'b';
    },
    /** Uang: lebih besar lebih baik (atau lebih kecil bila lowerWins), setara bila selisihnya ≤ 10%. */
    money(a: number, b: number, lowerWins = false): Best {
        const base = Math.max(Math.abs(a), Math.abs(b), 1);
        if (Math.abs(a - b) / base <= MONEY_TIE) return 'tie';
        return (a > b) !== lowerWins ? 'a' : 'b';
    },
};
const sideOnly = (best: Best): Side | null => (best === 'a' || best === 'b' ? best : null);

/** `endCash` adalah sisa uang bersih: uang tunai di akhir perbandingan dikurangi sisa pinjaman (`debt`). */
type Party = { payback: number | null; investment: number; risk: number; endCash: number; debt?: number };
export type Verdict = {
    title: string; payback: string; cash: string; risk: string;
    leader: Side | null; reason: 'payback' | 'cash' | null;
    fast: Side | null; richer: Side | null; safer: Side | null; caution: string | null;
    /** Keduanya punya biaya sebelum buka tetapi tidak ada yang balik modal: tidak ada pemenang. */
    stuck: boolean;
};

/**
 * Putusan perbandingan. Balik modal memutuskan lebih dulu (selisih ≥ 2 bulan); bila setara,
 * sisa uang bersih di akhir perbandingan menjadi penentu (selisih > 10%). Bila tidak ada yang balik
 * modal, tidak ada pemenang: judulnya mengatakan itu, dan sisa uang hanya jadi keterangan.
 * Risiko selalu tampil tersendiri, dengan peringatan bila yang unggul justru lebih berisiko.
 * Semua kalimat memakai nama rencana, bukan huruf A/B.
 */
export function compareVerdict(input: { nameA: string; nameB: string; horizon: number; a: Party; b: Party }): Verdict {
    const { nameA, nameB, horizon, a, b } = input;
    const names = { a: nameA, b: nameB };
    const party = { a, b };
    const safer = sideOnly(compareRules.risk(a.risk, b.risk));
    const richer = sideOnly(compareRules.money(a.endCash, b.endCash));
    const net = (a.debt ?? 0) > 0 || (b.debt ?? 0) > 0 ? ' Sudah dikurangi sisa pinjaman.' : '';

    const risk = safer
        ? `${names[safer]} lebih aman: ${riskText(party[safer].risk)} kemungkinan uangnya habis, dibanding ${riskText(party[otherSide(safer)].risk)}.`
        : a.risk < RISK_FLOOR && b.risk < RISK_FLOOR ? 'Kemungkinan uang habis keduanya di bawah 1%.'
        : a.risk === b.risk ? `Kemungkinan uang habis keduanya sama: ${riskText(a.risk)}.`
        : `Kemungkinan uang habis hampir sama: ${riskText(a.risk)} dan ${riskText(b.risk)}.`;
    const cash = richer
        ? `${names[richer]} menyisakan ${rupiah(party[richer].endCash)} di bulan ${horizon}, ${names[otherSide(richer)]} ${rupiah(party[otherSide(richer)].endCash)}.${net}`
        : `Hampir sama di bulan ${horizon}: ${rupiah(a.endCash)} dan ${rupiah(b.endCash)}.${net}`;

    let title: string, payback: string, leader: Side | null = null, reason: Verdict['reason'] = null, fast: Side | null = null, stuck = false;
    const byCash = () => {
        if (richer) { leader = richer; reason = 'cash'; return `${names[richer]} menyisakan uang lebih banyak`; }
        return null;
    };

    if (a.investment <= 0 || b.investment <= 0) {
        const missing = a.investment <= 0 && b.investment <= 0 ? 'Kedua rencana' : names[a.investment <= 0 ? 'a' : 'b'];
        payback = `${missing} tidak punya biaya sebelum buka, jadi balik modalnya tidak dihitung.`;
        title = byCash() ?? 'Balik modal belum bisa dibandingkan';
    } else if (a.payback === null && b.payback === null) {
        stuck = true;
        payback = `${nameA} dan ${nameB} sama-sama belum menutup biaya sebelum buka dalam ${horizon} bulan pada kondisi biasanya.`;
        title = `Belum ada yang balik modal dalam ${horizon} bulan`;
    } else {
        const when = (value: number | null) => (value === null ? `belum dalam ${horizon} bulan` : `di bulan ke-${value}`);
        const result = compareRules.payback(a.payback, b.payback, horizon);
        if (result === 'tie') {
            payback = `Hampir sama: ${nameA} ${when(a.payback)}, ${nameB} ${when(b.payback)}.`;
            title = byCash() ?? 'Kedua rencana hampir setara';
        } else {
            fast = result as Side;
            const slow = otherSide(fast);
            const gap = Math.abs(paybackRank(a.payback, horizon) - paybackRank(b.payback, horizon));
            payback = party[slow].payback === null
                ? `${names[fast]} ${when(party[fast].payback)}. ${names[slow]} belum balik modal dalam ${horizon} bulan.`
                : `${names[fast]} ${when(party[fast].payback)}, ${names[slow]} ${when(party[slow].payback)}: selisih ${gap} bulan.`;
            leader = fast; reason = 'payback';
            title = `${names[fast]} lebih cepat balik modal`;
        }
    }

    const lead = leader as Side | null;
    const caution = lead && safer === otherSide(lead)
        ? `Perhatikan: ${names[lead]} ${reason === 'payback' ? 'lebih cepat balik modal' : 'menyisakan uang lebih banyak'}, tetapi kemungkinan uangnya habis lebih tinggi.`
        : null;
    return { title, payback, cash, risk, leader: lead, reason, fast, richer, safer, caution, stuck };
}

/**
 * Sumbu tegak: garis bantu di kelipatan "bulat" (1, 2, 2,5, 5 × 10ⁿ) yang selalu memuat nol.
 * Batas bawah mengikuti data (plus sedikit ruang), bukan dibulatkan ke kelipatan berikutnya,
 * supaya sisi minus yang kecil tidak memakan sepertiga grafik.
 */
export function niceTicks(min: number, max: number, count = 5) {
    const span = max - min || 1;
    const raw = span / (count - 1);
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const norm = raw / magnitude;
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * magnitude;
    const hi = Math.max(step, Math.ceil(max / step) * step);
    const lo = min < 0 ? min - span * 0.06 : 0;
    const ticks: number[] = [];
    for (let value = Math.ceil(lo / step) * step; value <= hi + step / 2; value += step) ticks.push(Math.abs(value) < step / 1e6 ? 0 : value);
    return { lo, hi, ticks, step };
}

/** Mengukur lebar wadah grafik; wadahnya boleh menyusut sehingga grafik ikut menyempit di layar kecil. */
function useWidth<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        setWidth(Math.round(el.clientWidth));
        const observer = new ResizeObserver((entries) => { const w = entries[0]?.contentRect.width; if (w) setWidth(Math.round(w)); });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return [ref, width] as const;
}

const pickRow = (rows: Rows, month: number) => rows[month] ?? rows[rows.length - 1] ?? { month, p10: 0, p50: 0, p90: 0 };

function Swatch({ side }: { side: Side | 'band-a' | 'band-b' }) {
    return <svg className="bc-swatch" width="28" height="12" viewBox="0 0 28 12" aria-hidden="true">
        {side === 'a' && <line x1="1" x2="27" y1="6" y2="6" className="bc-line is-a" />}
        {side === 'b' && <line x1="1" x2="27" y1="6" y2="6" className="bc-line is-b" />}
        {side === 'band-a' && <rect x="0" y="1" width="28" height="10" rx="2" className="bc-band is-a" />}
        {side === 'band-b' && <rect x="0" y="1" width="28" height="10" rx="2" className="bc-band is-b" fill="url(#bc-hatch-key)" />}
    </svg>;
}

/** Penanda kondisi, sama dengan grafik Simulasi: kurang laku = danger (turun), laris = success (naik). */
function CaseIcon({ kind }: { kind: 'low' | 'high' }) {
    return <svg className="bc-case-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={kind === 'low' ? 'M3 7l6 6 4-4 8 8 M21 12v5h-5' : 'M3 17l6-6 4 4 8-8 M21 12V7h-5'} />
    </svg>;
}

function CheckMark() {
    return <svg className="bc-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" /></svg>;
}

/** Titik danger selalu berpasangan dengan kata (DESIGN.md §2: warna bukan satu-satunya penanda). */
function Alarm({ children }: { children: ReactNode }) {
    return <span className="bc-alarm"><i className="bc-alarm-dot" aria-hidden="true" />{children}</span>;
}

/** Nilai risiko dengan penanda "tinggi" mulai 10%. */
function RiskValue({ p }: { p: number }) {
    return p >= RISK_HIGH ? <Alarm>{riskText(p)}, tinggi</Alarm> : <>{riskText(p)}</>;
}

/** Uang tunai dengan penanda bila minus. */
function CashValue({ value, short = false }: { value: number; short?: boolean }) {
    const text = short ? <span className="bc-keep">{shortRupiah(value)}</span> : rupiah(value);
    return value < 0 ? <Alarm>{text}</Alarm> : <>{text}</>;
}

/** Uang tunai "biasanya" (P50) kedua rencana, pita kurang laku sampai laris, dan bulan balik modal. */
function CompareChart({ a, b, nameA, nameB, paybackA, paybackB }: { a: Rows; b: Rows; nameA: string; nameB: string; paybackA: number | null; paybackB: number | null }) {
    const [box, measured] = useWidth<HTMLDivElement>();
    const hatch = useId().replace(/:/g, '');
    const horizon = Math.max(a.length, b.length) - 1;
    const [picked, setPicked] = useState<number | null>(null);
    const month = Math.min(picked ?? horizon, horizon);
    const W = Math.max(260, measured || 640), H = W < 480 ? 220 : 300;
    const narrow = W < 480;
    const L = narrow ? 52 : 64, R = 8, T = 14, B = 28;
    const all = [...a, ...b];
    const scale = niceTicks(Math.min(0, ...all.map((m) => m.p10)), Math.max(0, ...all.map((m) => m.p90)));
    const span = scale.hi - scale.lo || 1;
    const x = (m: number) => L + (m / (horizon || 1)) * (W - L - R);
    const y = (v: number) => T + (1 - (v - scale.lo) / span) * (H - T - B);
    const line = (rows: Rows) => rows.map((m, i) => (i ? 'L' : 'M') + x(m.month).toFixed(1) + ' ' + y(m.p50).toFixed(1)).join(' ');
    const band = (rows: Rows) => rows.map((m, i) => (i ? 'L' : 'M') + x(m.month).toFixed(1) + ' ' + y(m.p90).toFixed(1)).join(' ')
        + ' ' + [...rows].reverse().map((m) => 'L' + x(m.month).toFixed(1) + ' ' + y(m.p10).toFixed(1)).join(' ') + ' Z';
    const xTicks = Array.from(new Set([0, Math.round(horizon / 2), horizon]));
    const pa = pickRow(a, month), pb = pickRow(b, month);
    const monthText = month === 0 ? 'Bulan 0, setelah membayar biaya sebelum buka' : 'Bulan ke-' + month;
    // Nilai bulan terpilih dibacakan lewat slider itu sendiri, bukan wilayah live yang berbunyi di setiap langkah.
    const valueText = `${monthText}. ${nameA} ${rupiah(pa.p50)}, ${nameB} ${rupiah(pb.p50)}, kondisi biasanya.`;
    const rows = Array.from({ length: horizon + 1 }, (_, i) => ({ month: i, a: pickRow(a, i).p50, b: pickRow(b, i).p50 }));
    const marks = ([['a', paybackA, a], ['b', paybackB, b]] as const).filter(([, at]) => at !== null && at <= horizon);

    return <div className="bc-chart">
        <svg className="bc-defs" width="0" height="0" aria-hidden="true" focusable="false">
            <defs>
                <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" x2="0" y1="0" y2="6" className="bc-hatch" /></pattern>
                <pattern id="bc-hatch-key" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" x2="0" y1="0" y2="6" className="bc-hatch" /></pattern>
            </defs>
        </svg>
        <ul className="bc-legend" aria-label="Keterangan grafik">
            <li><Swatch side="a" /><span><b>{nameA}</b>, biasanya</span></li>
            <li><Swatch side="b" /><span><b>{nameB}</b>, biasanya</span></li>
            <li><Swatch side="band-a" /><Swatch side="band-b" /><span>Antara kalau kurang laku dan kalau laris</span></li>
            {marks.length > 0 && <li><svg className="bc-swatch" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5" className="bc-payback-mark" /></svg><span>Bulan balik modal</span></li>}
        </ul>
        <div ref={box} className="bc-plot">
            <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Grafik uang tunai ${nameA} dan ${nameB} selama ${horizon} bulan pada kondisi biasanya. Angka tiap bulan ada di bagian "Lihat angka setiap bulan" di bawah grafik.`}>
                {scale.ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? 'bc-zero' : 'bc-grid'} /><text x={L - 8} y={y(v) + 4} textAnchor="end" className="bc-axis">{v === 0 ? 'Rp0' : compact(v)}</text></g>)}
                <path d={band(a)} className="bc-band is-a" />
                <path d={band(b)} className="bc-band is-b" fill={`url(#${hatch})`} />
                {xTicks.map((m, i) => <text key={m} x={x(m)} y={H - 8} textAnchor={i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'} className="bc-axis">{(narrow ? 'Bln ' : 'Bulan ') + m}</text>)}
                <path d={line(a)} className="bc-line is-a" />
                <path d={line(b)} className="bc-line is-b" />
                {marks.map(([side, at, rows]) => <circle key={side} cx={x(at!)} cy={y(pickRow(rows, at!).p50)} r="6" className={'bc-payback-mark is-' + side} />)}
                <line x1={x(month)} x2={x(month)} y1={T} y2={H - B} className="bc-cursor" />
                <circle cx={x(month)} cy={y(pa.p50)} r="5" className="bc-dot is-a" />
                <rect x={x(month) - 5} y={y(pb.p50) - 5} width="10" height="10" className="bc-dot is-b" transform={`rotate(45 ${x(month)} ${y(pb.p50)})`} />
            </svg>
        </div>
        <div className="bc-scrub">
            <label htmlFor="bc-month">Geser untuk melihat bulan lain</label>
            <p className="bc-scrub-month" aria-hidden="true">{monthText}</p>
            <input id="bc-month" type="range" min={0} max={horizon} step={1} value={month} aria-valuetext={valueText}
                onChange={(event) => setPicked(Number(event.target.value))} />
        </div>
        <dl className="bc-readout">
            {([['a', nameA, pa], ['b', nameB, pb]] as const).map(([side, name, row]) => <div key={side} className={'is-' + side}>
                <dt><Swatch side={side} /><span>{name}</span></dt>
                <dd className="bc-mid"><span className="bc-case-label">{month === 0 ? 'Sisa setelah biaya sebelum buka' : 'Biasanya'}</span><span className="bc-num"><CashValue value={row.p50} /></span></dd>
                {/* Di bulan 0 belum ada penjualan, jadi kurang laku dan laris pasti sama: rentangnya disembunyikan. */}
                {month > 0 && <dd className="bc-cases">
                    <span className="bc-case is-low"><CaseIcon kind="low" /><span className="bc-case-label">Kurang laku</span><span className="bc-num"><CashValue value={row.p10} /></span></span>
                    <span className="bc-case is-high"><CaseIcon kind="high" /><span className="bc-case-label">Laris</span><span className="bc-num">{rupiah(row.p90)}</span></span>
                </dd>}
            </div>)}
        </dl>
        <details className="bc-months">
            <summary>Lihat angka setiap bulan</summary>
            <div className="bc-table-wrap" tabIndex={0} role="region" aria-label="Uang tunai di akhir tiap bulan, kondisi biasanya">
                <table className="bc-table">
                    <thead><tr><th scope="col">Bulan</th><th scope="col">{nameA}</th><th scope="col">{nameB}</th></tr></thead>
                    <tbody>{rows.map((row) => <tr key={row.month}><th scope="row">{row.month}</th><td className="bc-num">{rupiah(row.a)}</td><td className="bc-num">{rupiah(row.b)}</td></tr>)}</tbody>
                </table>
            </div>
        </details>
    </div>;
}

const INVESTMENT_PARTS = [
    { key: 'equipment', name: 'Peralatan' },
    { key: 'renovation', name: 'Renovasi' },
    { key: 'deposit', name: 'Deposit sewa' },
] as const;
const MONTHLY_PARTS = [
    { key: 'rent', name: 'Sewa' },
    { key: 'wages', name: 'Gaji' },
    { key: 'utilities', name: 'Listrik dan air' },
    { key: 'internet', name: 'Internet' },
    { key: 'other', name: 'Lainnya' },
] as const;
const monthlyTotal = (plan: Ready) => MONTHLY_PARTS.reduce((sum, part) => sum + plan.costs[part.key], 0);
const loanText = (plan: Ready) => plan.funding.usesLoan ? `${rupiah(plan.funding.principal)}, ${plan.funding.months} bulan` : 'Tanpa pinjaman';


/** Sel tabel dengan tanda centang hanya untuk sisi yang lebih baik menurut aturan setara yang sama dengan putusan. */
function Cell({ side, best, numeric = true, children }: { side: Side; best: Best; numeric?: boolean; children: ReactNode }) {
    const win = best === side;
    // Nilai pendek ("Rp 290,7 jt", "<1%") tidak dipatahkan; teks panjang boleh membungkus.
    const keep = typeof children === 'string' && children.length <= 12;
    return <td data-compare-side={side} className={[numeric ? 'bc-num' : '', win ? 'is-best' : ''].filter(Boolean).join(' ') || undefined}>
        <span className="bc-cell-content">
            <span className={keep ? 'bc-keep' : undefined}>{children}</span>{win && <><CheckMark /><span className="fhd-sr-only"> (lebih baik)</span></>}
        </span>
    </td>;
}

/** Label baris; bila setara, kata "setara" ikut di labelnya (satu kali, bukan di kedua sel). */
function RowHead({ label, best }: { label: string; best: Best }) {
    return <th scope="row">{label}{best === 'tie' && <span className="bc-tie">setara</span>}</th>;
}

function Row({ label, a, b, best = null, numeric = true }: { label: string; a: ReactNode; b: ReactNode; best?: Best; numeric?: boolean }) {
    return <tr><RowHead label={label} best={best} /><Cell side="a" best={best} numeric={numeric}>{a}</Cell><Cell side="b" best={best} numeric={numeric}>{b}</Cell></tr>;
}

/** Ringkasan A/B dengan angka yang sejajar di semua ukuran layar. */
function ComparisonSummary({ first, second, a, b, aPayback, bPayback, horizon, netA, netB, anyDebt }: {
    first: Ready; second: Ready; a: Sim; b: Sim; aPayback: number | null; bPayback: number | null; horizon: number; netA: number; netB: number; anyDebt: boolean;
}) {
    const summary = useRef<HTMLDivElement>(null);
    const previous = useRef({ first: first.id, second: second.id });
    useLayoutEffect(() => {
        const last = previous.current;
        previous.current = { first: first.id, second: second.id };
        if (typeof Element.prototype.animate !== 'function') return;
        const swapped = last.first === second.id && last.second === first.id;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const distance = window.matchMedia('(max-width: 48rem)').matches ? 8 : 14;
        const animations: Animation[] = [];

        for (const [side, changed, offset] of [['a', last.first !== first.id, distance], ['b', last.second !== second.id, -distance]] as const) {
            if (!changed) continue;
            const frames = swapped && !reduced
                ? [{ opacity: .8, transform: `translateX(${offset}px)` }, { opacity: 1, transform: 'none' }]
                : [{ opacity: .8 }, { opacity: 1 }];
            const targets = summary.current?.querySelectorAll<HTMLElement>(`[data-compare-side="${side}"] > :first-child`);
            targets?.forEach((target) => {
                const animation = target.animate(frames, { duration: reduced ? 120 : swapped ? 240 : 160, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
                animation.id = `comparison-column-${side}`;
                animations.push(animation);
            });
        }
        return () => animations.forEach((animation) => animation.cancel());
    }, [first.id, second.id]);

    const payback = (value: number | null, sim: Sim) => sim.investment > 0 && value === null ? <Alarm>Belum dalam {horizon} bulan</Alarm> : months(value, horizon, sim.investment);
    const paybackOk = a.investment > 0 && b.investment > 0;
    return <div className="bc-summary" ref={summary}>
        <table className="bc-table">
            <caption className="fhd-sr-only">Ringkasan dua rencana</caption>
            <colgroup><col className="bc-col-label" /><col /><col /></colgroup>
            <thead><tr>
                <th scope="col"><span className="fhd-sr-only">Ukuran</span></th>
                {([['a', first], ['b', second]] as const).map(([side, plan]) => <th key={side} scope="col" data-compare-side={side}><span className="bc-summary-head"><Swatch side={side} />{plan.name}</span></th>)}
            </tr></thead>
            <tbody>
                <Row label="Balik modal, biasanya" a={payback(aPayback, a)} b={payback(bPayback, b)} best={paybackOk ? compareRules.payback(aPayback, bPayback, horizon) : null} />
                <Row label={`${anyDebt ? 'Sisa uang bersih' : 'Sisa uang'}, bulan ${horizon}`} a={<CashValue value={netA} short />} b={<CashValue value={netB} short />} best={compareRules.money(netA, netB)} />
                <Row label="Kemungkinan uang habis" a={<RiskValue p={a.depletedProbability} />} b={<RiskValue p={b.depletedProbability} />} best={compareRules.risk(a.depletedProbability, b.depletedProbability)} />
            </tbody>
        </table>
    </div>;
}

/** Bandingkan dua usaha: tiap rencana memakai asumsi tersimpannya sendiri. Pasangan yang dipilih ikut di URL. */
export function BusinessComparison({ plans, preferredId }: { plans: Plan[]; preferredId: string | null }) {
    const candidates = useMemo(() => plans.filter(isReady), [plans]);
    const [params, setParams] = useSearchParams();
    // Each swap mirrors the icon once more, so its arrows turn to point the other way.
    const [swaps, setSwaps] = useState(0);
    const firstId = params.get('rencana') ?? preferredId ?? '';
    const secondId = params.get('banding') ?? '';
    const first = candidates.find((plan) => plan.id === firstId) ?? candidates[0];
    const second = candidates.find((plan) => plan.id === secondId && plan.id !== first?.id) ?? candidates.find((plan) => plan.id !== first?.id);
    const choose = (a: string, b: string) => setParams((current) => {
        const next = new URLSearchParams(current);
        next.set('rencana', a);
        next.set('banding', b);
        return next;
    }, { replace: true });

    // Simulasi dua rencana butuh waktu; pilihan baru tampil dulu, hasil lama diredupkan sampai yang baru siap.
    const pair = useMemo(() => (first && second ? { first, second } : null), [first, second]);
    const shown = useDeferredValue(pair);
    const stale = shown !== pair;
    const values = useMemo(() => {
        if (!shown) return null;
        // Pengaturan tetap (12 bulan, seed bersama) untuk keduanya: urutan A/B tidak memengaruhi hasil.
        const run = (plan: Ready) => simulateCash({ sales: plan.sales, costs: plan.costs, funding: plan.funding }, COMPARE_SETTINGS);
        return { a: run(shown.first), b: run(shown.second), horizon: COMPARE_SETTINGS.months };
    }, [shown]);

    const option = (plan: Ready) => ({ value: plan.id, label: plan.name, secondaryLabel: plan.location || plan.category });

    if (candidates.length < 2) {
        const drafts = plans.filter((plan) => !isReady(plan));
        const draftNames = drafts.slice(0, 2).map((plan) => plan.name).join(' dan ') + (drafts.length > 2 ? ` dan ${drafts.length - 2} lainnya` : '');
        const ready = candidates[0];
        const needed = ready ? 'satu rencana lagi' : 'dua rencana';
        return <section className="fhd bc" aria-labelledby="compare-business-title">
            <div className="fh-heading"><h1 id="compare-business-title">Bandingkan dua usaha</h1></div>
            <div className="bc-empty">
                <p className="bc-empty-title">{ready ? 'Butuh satu rencana lagi' : 'Belum ada rencana yang siap dibandingkan'}</p>
                <p>Perbandingan memakai hasil simulasi, jadi kamu butuh {needed} yang sudah disimulasikan. {ready ? `Baru ${ready.name} yang siap.` : ''}{drafts.length > 0
                    ? ` ${draftNames} masih draft: selesaikan sampai langkah Tinjau, lalu jalankan simulasinya.`
                    : ready ? ' Buat rencana kedua di lokasi atau untuk usaha lain.' : ' Mulai dengan rencana pertamamu, lalu buat satu lagi untuk dibandingkan.'}</p>
                <div className="bc-actions">
                    {drafts.length === 1
                        ? <Link className="fh-primary" to={`/beranda/rencana/${drafts[0]!.id}`}>Lanjutkan {drafts[0]!.name}</Link>
                        : drafts.length > 1 ? <Link className="fh-primary" to="/beranda/rencana">Buka daftar rencana</Link>
                        : <Link className="fh-primary" to="/beranda/baru">{ready ? 'Buat rencana kedua' : 'Buat rencana pertama'}</Link>}
                    {drafts.length > 0 && <Link className="fh-secondary" to="/beranda/baru">Buat rencana baru</Link>}
                </div>
            </div>
        </section>;
    }
    if (!first || !second || !shown || !values) return null;
    const A = shown.first, B = shown.second;

    const issues = [values.a.issues.length > 0 ? A : null, values.b.issues.length > 0 ? B : null].filter((plan): plan is Ready => plan !== null);
    const aPayback = values.a.investment > 0 ? values.a.medianPayback : null;
    const bPayback = values.b.investment > 0 ? values.b.medianPayback : null;
    const endCash = (r: Sim) => r.months[r.months.length - 1]?.p50 ?? 0;
    // Uang tunai di kas masih memuat pinjaman yang belum lunas; putusan memakai sisa uang bersih.
    const debtA = loanBalance(A.funding, values.horizon), debtB = loanBalance(B.funding, values.horizon);
    const netA = endCash(values.a) - debtA, netB = endCash(values.b) - debtB;
    const anyDebt = debtA > 0 || debtB > 0;
    const verdict = compareVerdict({
        nameA: A.name, nameB: B.name, horizon: values.horizon,
        a: { payback: aPayback, investment: values.a.investment, risk: values.a.depletedProbability, endCash: netA, debt: debtA },
        b: { payback: bPayback, investment: values.b.investment, risk: values.b.depletedProbability, endCash: netB, debt: debtB },
    });
    const advantages = [
        [verdict.fast, 'lebih cepat balik modal'],
        [verdict.richer, 'menyisakan uang lebih banyak'],
        [verdict.safer, 'lebih kecil kemungkinannya kehabisan uang'],
    ] as const;
    const split = advantages.some(([side]) => side === 'a') && advantages.some(([side]) => side === 'b');
    const tradeOff = split ? ([['a', A], ['b', B]] as const).map(([side, plan]) =>
        plan.name + ' ' + advantages.filter(([winner]) => winner === side).map(([, description]) => description).join(' dan ')
    ).join(', sedangkan ') + '.' : null;
    const paybackOk = values.a.investment > 0 && values.b.investment > 0;
    const paybackBest = (a: number | null, b: number | null) => (paybackOk ? compareRules.payback(a, b, values.horizon) : null);
    const ownSettings = (plan: Ready) => {
        const { months: own, salesChange } = plan.cashSettings;
        const parts = [own !== values.horizon ? `${own} bulan` : null, salesChange !== 0 ? `penjualan ${salesChange > 0 ? '+' : '−'}${Math.abs(salesChange)}%` : null].filter(Boolean);
        return parts.length > 0 ? `${plan.name} (di sana ${parts.join(', ')})` : null;
    };
    const differing = [ownSettings(A), ownSettings(B)].filter((text): text is string => text !== null);
    const apart = A.coordinates && B.coordinates ? distanceKm(A.coordinates, B.coordinates) : null;
    const apartText = apart === null ? null
        : apart === 0 ? 'Titik yang sama'
        : apart < 0.01 ? 'Kurang dari 10 m garis lurus'
        : apart < 1 ? `${Math.round(apart * 1000 / 10) * 10} m garis lurus`
        : `${apart.toLocaleString('id-ID', { maximumFractionDigits: 1 })} km garis lurus`;

    return <section className={'fhd bc' + (stale ? ' is-stale' : '')} aria-labelledby="compare-business-title" aria-busy={stale}>
        <div className="fh-heading"><h1 id="compare-business-title">Bandingkan dua usaha</h1></div>

        <div className="bc-pickers">
            <div className="bc-picker"><span id="bc-pick-a"><Swatch side="a" />Rencana A</span>
                <Select id="bc-select-a" labelledBy="bc-pick-a bc-select-a" value={first.id} options={candidates.filter((plan) => plan.id !== second.id).map(option)} onChange={(id) => choose(id, second.id)} /></div>
            <button type="button" className="bc-swap" onClick={() => { setSwaps((n) => n + 1); choose(second.id, first.id); }} aria-label="Tukar Rencana A dan B">
                <svg style={{ '--bc-swap-turn': `${swaps * 180}deg` } as CSSProperties} width="20" height="20"viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4L3 8l4 4 M3 8h14 M17 20l4-4-4-4 M21 16H7" /></svg>
                <span>Tukar</span>
            </button>
            <div className="bc-picker"><span id="bc-pick-b"><Swatch side="b" />Rencana B</span>
                <Select id="bc-select-b" labelledBy="bc-pick-b bc-select-b" value={second.id} options={candidates.filter((plan) => plan.id !== first.id).map(option)} onChange={(id) => choose(first.id, id)} /></div>
        </div>
        <p className="bc-basis" role="status">{stale ? 'Menghitung ulang perbandingan…' : `Perbandingan ${values.horizon} bulan`}</p>

        {issues.length > 0 ? <div className="bc-blocked" role="alert">
            <p className="bc-empty-title">Asumsi {issues.map((plan) => plan.name).join(' dan ')} perlu diperiksa dulu</p>
            <p>Perbandingan baru bisa dihitung setelah asumsinya lolos tinjauan.</p>
            <div className="bc-actions">{issues.map((plan) => <Link key={plan.id} className="fh-secondary" to={planPath(plan, 'tinjau')}>Periksa {plan.name}</Link>)}</div>
        </div> : <>
            <ComparisonSummary first={A} second={B} a={values.a} b={values.b} aPayback={aPayback} bPayback={bPayback} horizon={values.horizon} netA={netA} netB={netB} anyDebt={anyDebt} />
            <div className={'bc-verdict' + (verdict.stuck ? ' is-stuck' : '')}>
                <h2 className="bc-verdict-title">{verdict.stuck && <i className="bc-alarm-dot" aria-hidden="true" />}{tradeOff && !verdict.stuck ? 'Keunggulan tiap rencana' : verdict.title}</h2>
                {tradeOff && <p className="bc-verdict-next">{tradeOff}</p>}
                <p className="bc-verdict-estimate">Estimasi berdasarkan asumsimu. Cek kondisi usaha di lapangan.</p>
            </div>

            <section className="bc-section bc-locations" aria-labelledby="bc-location-title">
                <div className="bc-location-heading">
                    <h2 id="bc-location-title">Lokasi usaha</h2>
                    {apartText && <p>{apartText}</p>}
                </div>
                {(A.coordinates || B.coordinates) && <Suspense fallback={<div className="bc-map-loading" role="status">Memuat peta…</div>}>
                    <ComparisonMap a={A.coordinates} b={B.coordinates} />
                </Suspense>}
                <ul className="bc-location-list">
                    {([[A, 'A'], [B, 'B']] as const).map(([plan, side]) => <li key={plan.id}>
                        <span className={`bc-location-key is-${side.toLowerCase()}`}>{side}</span>
                        <div>
                            <strong>{plan.location || plan.name}</strong>
                            {!plan.coordinates && <p>Titik belum tersedia di peta.</p>}
                            {plan.signal ? <>
                                <p>Skor {Math.round(plan.signal.score)}/100 · kisaran {plan.signal.scoreRange.map(Math.round).sort((a, b) => a - b).join('–')}</p>
                                <details className="bc-location-data">
                                    <summary>Data sekitar</summary>
                                    <p>{plan.signal.headline}</p>
                                    <p>{plan.signal.equivalentCompetitors.toLocaleString('id-ID', { maximumFractionDigits: 1 })} pesaing setara · {plan.signal.facilityCount} fasilitas</p>
                                </details>
                            </> : <p>Belum dianalisis</p>}
                            <Link to={planPath(plan, 'lokasi')} aria-label={`Analisis lokasi ${plan.name}`}>{plan.signal ? 'Lihat analisis' : 'Analisis lokasi'}</Link>
                        </div>
                    </li>)}
                </ul>
            </section>

            <section className="bc-section" aria-labelledby="bc-cash-title">
                <div>
                    <h2 id="bc-cash-title">Uang tunai per bulan</h2>
                    <p className="bc-note">Bulan 0 menunjukkan kas setelah biaya awal dibayar.</p>
                </div>
                <CompareChart a={values.a.months} b={values.b.months} nameA={A.name} nameB={B.name} paybackA={aPayback} paybackB={bPayback} />
            </section>

            <details className="bc-details bc-all">
                <summary>Semua angka dan asumsi</summary>
                <div className="bc-method">
                    <p className="bc-note">Kedua rencana dihitung selama {values.horizon} bulan dengan skenario naik-turun penjualan yang sama.
                        {differing.length > 0 && <> Angka {differing.join(' dan ')} bisa berbeda dari halaman simulasinya.</>}
                    </p>
                    <p className="bc-note">Kemungkinan uang habis dihitung dari skenario saat uang tunai sempat minus. Angka 10% atau lebih ditandai tinggi.
                        {anyDebt && ' Sisa uang bersih adalah uang tunai pada akhir perbandingan setelah dikurangi sisa pinjaman.'}
                    </p>
                </div>
                <div className="bc-tables">
                    {([
                        ['Hasil', <>
                            <Row label="Balik modal, kalau kurang laku" a={months(values.a.payback.conservative, values.horizon, values.a.investment)} b={months(values.b.payback.conservative, values.horizon, values.b.investment)} best={paybackBest(values.a.payback.conservative, values.b.payback.conservative)} />
                            <Row label="Balik modal, biasanya" a={months(aPayback, values.horizon, values.a.investment)} b={months(bPayback, values.horizon, values.b.investment)} best={paybackBest(aPayback, bPayback)} />
                            <Row label="Balik modal, kalau laris" a={months(values.a.payback.optimistic, values.horizon, values.a.investment)} b={months(values.b.payback.optimistic, values.horizon, values.b.investment)} best={paybackBest(values.a.payback.optimistic, values.b.payback.optimistic)} />
                            <Row label={`Uang tunai di bulan ${values.horizon}, biasanya`} a={<CashValue value={endCash(values.a)} />} b={<CashValue value={endCash(values.b)} />} best={anyDebt ? null : compareRules.money(netA, netB)} />
                            {anyDebt && <Row label={`Sisa pinjaman di bulan ${values.horizon}`} a={rupiah(debtA)} b={rupiah(debtB)} />}
                            {anyDebt && <Row label={`Sisa uang bersih di bulan ${values.horizon}`} a={<CashValue value={netA} />} b={<CashValue value={netB} />} best={compareRules.money(netA, netB)} />}
                        </>],
                        ['Penjualan', <>
                            <Row label="Jenis usaha" a={A.category} b={B.category} numeric={false} />
                            <Row label="Harga per transaksi" a={rupiah(A.sales.price)} b={rupiah(B.sales.price)} />
                            <Row label="Pembeli per hari" a={`${A.sales.customersLow}–${A.sales.customersHigh}`} b={`${B.sales.customersLow}–${B.sales.customersHigh}`} />
                            <Row label="Buka per bulan" a={`${A.sales.days} hari`} b={`${B.sales.days} hari`} />
                        </>],
                        ['Biaya', <>
                            <Row label="Biaya sebelum buka" a={rupiah(values.a.investment)} b={rupiah(values.b.investment)} best={compareRules.money(values.a.investment, values.b.investment, true)} />
                            {INVESTMENT_PARTS.map((part) => <Row key={part.key} label={part.name} a={rupiah(A.costs[part.key])} b={rupiah(B.costs[part.key])} />)}
                            <Row label="Modal barang per transaksi (HPP)" a={rupiah(A.costs.hpp)} b={rupiah(B.costs.hpp)} />
                            {MONTHLY_PARTS.map((part) => <Row key={part.key} label={part.name + ' per bulan'} a={rupiah(A.costs[part.key])} b={rupiah(B.costs[part.key])} />)}
                            <Row label="Biaya tetap per bulan" a={rupiah(monthlyTotal(A))} b={rupiah(monthlyTotal(B))} best={compareRules.money(monthlyTotal(A), monthlyTotal(B), true)} />
                        </>],
                        ['Modal', <>
                            <Row label="Uang sendiri" a={rupiah(A.funding.ownCapital)} b={rupiah(B.funding.ownCapital)} />
                            <Row label="Pinjaman" a={loanText(A)} b={loanText(B)} />
                        </>],
                    ] as const).map(([title, body]) => <div key={title} className="bc-table-wrap" tabIndex={0} role="region" aria-label={'Tabel ' + title.toLowerCase()}>
                        <table className="bc-table">
                            <caption>{title}</caption>
                            <colgroup><col className="bc-col-label" /><col /><col /></colgroup>
                            <thead><tr><th scope="col"><span className="fhd-sr-only">Ukuran</span></th><th scope="col">{A.name}</th><th scope="col">{B.name}</th></tr></thead>
                            <tbody>{body}</tbody>
                        </table>
                    </div>)}
                </div>
            </details>

            <footer className="bc-end">
                <div className="bc-actions">
                    {[A, B].map((plan) => <Link key={plan.id} className="fh-secondary" to={planPath(plan, 'simulasi')}>Buka simulasi {plan.name}</Link>)}
                </div>
            </footer>
        </>}
    </section>;
}
