import type { CSSProperties } from 'react';
import { exampleCosts } from '../home/costs';

/**
 * "Tangki kas bocor": the laundry example's cash as liquid in a tank, drained by scroll.
 * One custom property, --drain (0–1), drives everything in CSS: the level, the leak, the
 * callouts, the live "Rp… jt" readout (an @property integer used as a counter) and the empty
 * alarm. The pinned hero writes --drain directly; the plain-scroll section writes it on itself.
 * Resting style is the finished picture (--drain defaults to 1), so reduced motion and no-JS
 * show the whole story.
 *
 * Numbers are the landing page's one example, never new ones: funds Rp30 jt are the savings
 * (Rp21 jt) plus loan (Rp9 jt) in "Cara kerja", the costs come from exampleCosts('Laundry').
 */
const EX = exampleCosts('Laundry');
export const TANK_FUNDS = 21_000_000 + 9_000_000;
const SETUP = EX.equipment + EX.renovation;
const DEPOSIT = EX.deposit;
const MONTHLY = EX.rent + EX.wages + EX.utilities + EX.internet + EX.other;
const LEFT_AFTER_OPENING = Math.max(0, TANK_FUNDS - SETUP - DEPOSIT);
const EMPTY_MONTH = Math.max(1, Math.ceil(LEFT_AFTER_OPENING / MONTHLY));
const jt = (n: number) => `Rp${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n / 1_000_000)} jt`;

const vars = {
  '--funds': Math.round(TANK_FUNDS / 1_000_000),
  '--a1': (SETUP / TANK_FUNDS).toFixed(4),
  '--a2': (DEPOSIT / TANK_FUNDS).toFixed(4),
  '--a3': (LEFT_AFTER_OPENING / TANK_FUNDS).toFixed(4),
} as CSSProperties;

const STEPS = [
  { label: 'Mesin & renovasi', amount: `−${jt(SETUP)}`, note: 'yang biasanya sudah dihitung' },
  { label: 'Uang jaminan sewa', amount: `−${jt(DEPOSIT)}`, note: 'ditahan pemilik tempat' },
  { label: 'Biaya tetap', amount: `−${jt(MONTHLY)}/bulan`, note: 'sewa, gaji, tagihan, walau sepi' },
];

export function CashTank() {
  return <div className="lv-tank" style={vars} role="group" aria-label={`Contoh laundry: dana ${jt(TANK_FUNDS)} habis di bulan ke-${EMPTY_MONTH}`}>
    <div className="lv-tank-head"><span>Dana awal <b>{jt(TANK_FUNDS)}</b></span><span className="lv-tag">CONTOH · LAUNDRY</span></div>
    <div className="lv-tank-body">
      <svg className="lv-tank-art" viewBox="0 0 230 360" aria-hidden="true">
        <defs><clipPath id="lv-tank-clip"><rect x="46" y="20" width="140" height="300" rx="16" /></clipPath></defs>
        {[0, 1, 2, 3].map((k) => <g key={k} className="lv-tank-tick"><path d={`M30 ${20 + k * 100}H40`} /><text x="26" y={24 + k * 100} textAnchor="end">{30 - k * 10}</text></g>)}
        <text className="lv-tank-unit" x="26" y="344" textAnchor="end">JT</text>
        <g clipPath="url(#lv-tank-clip)">
          <rect className="lv-tank-glass" x="46" y="20" width="140" height="300" />
          <g className="lv-tank-liquid">
            <path className="lv-tank-wave is-back" d="M-94 22q17.5-9 35 0t35 0t35 0t35 0t35 0t35 0t35 0t35 0t35 0t35 0V330H-94Z" />
            <path className="lv-tank-wave" d="M-94 24q17.5-8 35 0t35 0t35 0t35 0t35 0t35 0t35 0t35 0t35 0t35 0V330H-94Z" />
          </g>
          <path className="lv-tank-bubbles" d="M80 300v-1M120 280v-1M150 305v-1M100 260v-1" />
        </g>
        <rect className="lv-tank-frame" x="46" y="20" width="140" height="300" rx="16" />
        <path className="lv-tank-tap" d="M186 300h18a6 6 0 0 1 6 6v8" />
        {[0, 1, 2].map((k) => <circle key={k} className="lv-tank-drip" cx="210" cy="322" r="3.5" style={{ '--k': k } as CSSProperties} />)}
        <path className="lv-tank-floor" d="M30 350H222" />
      </svg>
      <p className="lv-tank-readout" aria-hidden="true">Sisa <b /></p>
      <ol className="lv-tank-steps">
        {STEPS.map((step, i) => <li key={step.label} className={`is-s${i + 1}`}><span><b>{step.label}</b><small>{step.note}</small></span><em>{step.amount}</em></li>)}
        <li className="lv-tank-alarm"><span><b>Kas habis di bulan ke-{EMPTY_MONTH}</b><small>sebelum pembeli sempat ramai</small></span></li>
      </ol>
    </div>
    <p className="lv-tank-note">Contoh tanpa pemasukan di bulan awal. Angkanya sama dengan contoh di Cara kerja.</p>
  </div>;
}
