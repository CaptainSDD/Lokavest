import type { CSSProperties, ReactElement } from 'react';

/**
 * One drawing per beginner question, all from the same laundry example as the simulator.
 * Pure SVG; the finished picture is the resting style, and animations start when the parent
 * `.lv-reveal` gains `is-in`, so reduced motion shows the end state. Text stays in the mono data
 * face at sizes that remain legible when the tile scales (viewBox 300 × 150 unless noted).
 */

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

function Frame({ children, box = '0 0 300 150' }: { children: React.ReactNode; box?: string }) {
  return <svg className="fv" viewBox={box} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

/** Skor lokasi: a gauge that sweeps to 72 and the five things it weighs. */
export function VizScore() {
  const parts: [string, number][] = [['Pembeli', 0.82], ['Akses', 0.7], ['Saingan', 0.55], ['Fasilitas', 0.78], ['Risiko', 0.66]];
  return <Frame>
    <path className="fv-track" d="M40 118A70 70 0 0 1 180 118" />
    <path className="fv-arc fv-draw" d="M40 118A70 70 0 0 1 180 118" pathLength={1} style={v({ '--to': 0.72 })} />
    <text className="fv-num" x="110" y="104" textAnchor="middle">72</text>
    <text className="fv-cap" x="110" y="124" textAnchor="middle">DARI 100</text>
    {parts.map(([label, val], i) => <g key={label} transform={`translate(204 ${28 + i * 22})`}>
      <text className="fv-cap" x="0" y="-5">{label}</text>
      <rect className="fv-bar-bg" x="0" y="0" width="80" height="6" rx="1" />
      <rect className="fv-bar fv-grow-x" x="0" y="0" width={80 * val} height="6" rx="1" style={v({ '--i': i })} />
    </g>)}
  </Frame>;
}

/** Saingan: your shop in the middle, rivals inside the 800 m and 1.5 km rings. */
export function VizRivals() {
  const rivals: [number, number][] = [[-34, -22], [44, -50], [54, 12], [-58, 26], [14, 50], [-24, 58]];
  return <Frame>
    <g transform="translate(160 76)">
      <circle className="fv-ring" r="38" /><circle className="fv-ring is-far" r="68" />
      <text className="fv-cap" x="0" y="-43" textAnchor="middle">800 m</text>
      <text className="fv-cap" x="72" y="-52">1,5 km</text>
      {rivals.map(([x, y], i) => <rect key={i} className="fv-rival fv-pop" x={x - 5} y={y - 5} width="10" height="10" rx="1.5" style={v({ '--i': i })} />)}
      <circle className="fv-me-halo" r="14" /><circle className="fv-me" r="6" />
    </g>
    <text className="fv-cap" x="8" y="20">6 TOKO SEJENIS</text>
    <rect className="fv-rival" x="8" y="32" width="8" height="8" rx="1.5" /><text className="fv-cap" x="22" y="40">PESAING</text>
    <circle className="fv-me" cx="12" cy="56" r="4" /><text className="fv-cap" x="22" y="60">TOKOMU</text>
  </Frame>;
}

/** Pembeli: a day-by-day spread with the likely range lit. */
export function VizBuyers() {
  const h = [10, 18, 30, 46, 64, 80, 86, 74, 56, 38, 24, 14];
  return <Frame>
    <path className="fv-axis" d="M20 120H280" />
    {h.map((val, i) => {
      const on = i >= 3 && i <= 8;
      return <rect key={i} className={`fv-col fv-grow-y ${on ? 'is-on' : ''}`} x={26 + i * 21} y={120 - val} width="15" height={val} rx="1.5" style={v({ '--i': i })} />;
    })}
    <path className="fv-brace" d="M89 130V136H215V130" />
    <text className="fv-num is-sm" x="152" y="22" textAnchor="middle">12–28</text>
    <text className="fv-cap" x="152" y="148" textAnchor="middle">ORANG PER HARI</text>
  </Frame>;
}

/** Biaya: the example laundry's start-up costs as plain bars. */
export function VizCosts() {
  const rows: [string, string, number][] = [['Mesin cuci', 'Rp20 jt', 1], ['Renovasi', 'Rp3 jt', 0.15], ['Deposit sewa', 'Rp2 jt', 0.1]];
  return <Frame>
    {rows.map(([label, amount, w], i) => <g key={label} transform={`translate(0 ${20 + i * 38})`}>
      <text className="fv-cap" x="8" y="0">{label.toUpperCase()}</text>
      <text className="fv-val" x="292" y="0" textAnchor="end">{amount}</text>
      <rect className="fv-bar-bg" x="8" y="8" width="284" height="12" rx="1.5" />
      <rect className="fv-bar fv-grow-x" x="8" y="8" width={284 * w} height="12" rx="1.5" style={v({ '--i': i })} />
    </g>)}
  </Frame>;
}

function mulberry(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const FAN = (() => {
  const rnd = mulberry(7);
  const steps = 12, x0 = 24, dx = 27, base = 124;
  const paths: number[][] = [];
  for (let k = 0; k < 70; k++) {
    const drift = -4 + 12 * rnd();
    let y = base;
    const ys = [y];
    for (let i = 1; i <= steps; i++) { y = Math.min(150, Math.max(14, y - drift - 2.2 + (rnd() - 0.5) * 11)); ys.push(y); }
    paths.push(ys);
  }
  const at = (i: number, q: number) => paths.map((p) => p[i]!).sort((a, b) => a - b)[Math.floor(q * (paths.length - 1))]!;
  const line = (q: number) => Array.from({ length: steps + 1 }, (_, i) => `${i ? 'L' : 'M'}${x0 + i * dx} ${at(i, q).toFixed(1)}`).join('');
  const band = line(0.1) + Array.from({ length: steps + 1 }, (_, j) => { const i = steps - j; return `L${x0 + i * dx} ${at(i, 0.9).toFixed(1)}`; }).join('') + 'Z';
  return { d: paths.map((ys) => ys.map((y, i) => `${i ? 'L' : 'M'}${x0 + i * dx} ${y.toFixed(1)}`).join('')), band, mid: line(0.5), top: line(0.1), low: line(0.9), x0, dx, steps };
})();

/** Untung atau rugi: 70 of the 1.000 tries drawn at once, with the middle path and the range. */
export function VizFan() {
  return <Frame box="0 0 420 170">
    <path className="fv-axis is-dash" d="M24 124H348" />
    <path className="fv-band" d={FAN.band} />
    {FAN.d.map((d, i) => <path key={i} className="fv-try" d={d} />)}
    <path className="fv-rng" d={FAN.top} /><path className="fv-rng is-warm" d={FAN.low} />
    <path className="fv-mid fv-draw" d={FAN.mid} pathLength={1} style={v({ '--to': 1 })} />
    <text className="fv-cap" x="26" y="142">MODAL AWAL</text>
    <text className="fv-cap" x="356" y="38">BAGUS</text>
    <text className="fv-cap is-ink" x="356" y="84">TENGAH</text>
    <text className="fv-cap" x="356" y="136">BERAT</text>
    <text className="fv-num is-sm" x="26" y="28">1.000</text>
    <text className="fv-cap" x="26" y="42">KEMUNGKINAN DICOBA</text>
  </Frame>;
}

/** Titik impas: where the sales line crosses the cost line. */
export function VizBreakEven() {
  const start = { x: 30, y: 120 };
  const end = { x: 270, y: 24 };
  const costY = 74;
  const breakEvenX = start.x + (end.x - start.x) * (start.y - costY) / (start.y - end.y);

  return <Frame>
    <path className="fv-loss" d={`M${start.x} ${start.y}V${costY}H${breakEvenX}Z`} />
    <path className="fv-win" d={`M${breakEvenX} ${costY}L${end.x} ${end.y}V${costY}Z`} />
    <path className="fv-axis" d="M30 20V120H280" />
    <path className="fv-cost" d={`M${start.x} ${costY}H${end.x}`} />
    <path className="fv-sales fv-draw" d={`M${start.x} ${start.y}L${end.x} ${end.y}`} pathLength={1} style={v({ '--to': 1 })} />
    <path className="fv-axis is-dash" d={`M${breakEvenX} ${costY}V${start.y}`} />
    <circle className="fv-me fv-pop" cx={breakEvenX} cy={costY} r="6" />
    <text className="fv-cap" x={breakEvenX} y="136" textAnchor="middle">9 ORANG/HARI</text>
    <text className="fv-cap" x="63" y="91">RUGI</text><text className="fv-cap" x="226" y="66">UNTUNG</text>
    <text className="fv-cap" x="274" y="90" textAnchor="end">BIAYA TETAP</text>
  </Frame>;
}

/** Kalau sepi: ten wallets in a normal month and when buyers drop 30%. */
export function VizQuiet() {
  const rows: [string, number][] = [['NORMAL', 0], ['PEMBELI −30%', 3]];
  return <Frame>
    {rows.map(([label, out], r) => <g key={label} transform={`translate(0 ${14 + r * 62})`}>
      <text className="fv-cap" x="10" y="0">{label}</text>
      <text className="fv-val" x="290" y="0" textAnchor="end">{out} DARI 10 KAS HABIS</text>
      {Array.from({ length: 10 }, (_, i) => <rect key={i} className={`fv-wallet fv-pop ${i < out ? 'is-out' : ''}`} x={10 + i * 28} y="10" width="22" height="30" rx="3" style={v({ '--i': i + r * 3 })} />)}
    </g>)}
  </Frame>;
}

/** Draft: filling in, saved, and picking it up again. Narrow frame because its tile is the narrowest. */
export function VizDraft() {
  const steps = ['ISI', 'SIMPAN', 'LANJUT'];
  return <Frame box="0 0 200 130">
    <text className="fv-cap" x="100" y="22" textAnchor="middle">BERHENTI KAPAN SAJA</text>
    <path className="fv-axis" d="M32 66H168" />
    <path className="fv-mid fv-draw" d="M32 66H168" pathLength={1} style={v({ '--to': 1 })} />
    {steps.map((st, i) => <g key={st} transform={`translate(${32 + i * 68} 66)`}>
      <circle className="fv-step fv-pop" r="14" style={v({ '--i': i * 2 })} />
      <path className="fv-check" d="M-6 0l4 4 8-8" />
      <text className="fv-cap" y="34" textAnchor="middle">{st}</text>
    </g>)}
  </Frame>;
}

export const FEATURE_ART: Record<string, () => ReactElement> = {
  score: VizScore, rivals: VizRivals, buyers: VizBuyers, costs: VizCosts, fan: VizFan, even: VizBreakEven, quiet: VizQuiet, draft: VizDraft,
};
