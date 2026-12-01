import type { BusinessType } from '@framing/scoring';
import { CATEGORY_OPTIONS } from './finance-plan';
import foxMascot from './fox-mascot.png';
import { ShopBody, ShopDefs } from './ShopBody';
import './entry-visual.css';

/**
 * Decorative storefront for the plan detail page: the same building the identity step shows for this business type,
 * with the plan's name on the board, two coin stacks beside it and the mascot peeking in.
 */
export function PlanScene({ name, type }: { name: string; type?: BusinessType }) {
  const sign = name.length > 18 ? `${name.slice(0, 17)}…` : name;
  const category = CATEGORY_OPTIONS.find((option) => option.value === type)?.label;
  return <div className="fh-scene" aria-hidden="true">
    <svg viewBox="0 0 280 190">
      <ShopDefs />
      <ellipse cx="118" cy="178" rx="108" ry="9" fill="#1B3769" opacity=".2" filter="url(#fev-blur)" />
      <ShopBody type={type} />
      <rect x="24" y="14" width="172" height="48" rx="7" fill="#1B3769" stroke="#F6F8FB" strokeWidth="3" />
      <text className="fh-scene-sign-name" x="110" y={category ? 38 : 44} textAnchor="middle" fontSize={sign.length > 12 ? 14 : 18}>{sign}</text>
      {category && <text className="fh-scene-sign-type" x="110" y="52" textAnchor="middle">{category}</text>}
      {[0, 1, 2].map((k) => <Coin key={`a${k}`} cx={232} cy={170 - k * 9} />)}
      {[0, 1, 2, 3, 4].map((k) => <Coin key={`b${k}`} cx={262} cy={170 - k * 9} />)}
      <g className="fh-scene-drop"><Coin cx={262} cy={118} /></g>
    </svg>
    <img className="fh-scene-fox" src={foxMascot} width="640" height="570" alt="" />
  </div>;
}

const CHECKLIST = ['Lokasi', 'Penjualan', 'Biaya', 'Modal'];

/**
 * Line-only clipboard for the empty corner above the storefront: the four plan steps the
 * "Ubah …" links edit, each ticked, with a pencil resting beside it.
 */
export function PlanSky() {
  return <svg className="fh-sky" viewBox="0 0 320 210" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <g transform="rotate(-4 150 105)">
      <rect className="fh-sky-ln fh-sky-paper" x="78" y="20" width="148" height="180" rx="6" />
      <rect className="fh-sky-ln fh-sky-paper" x="122" y="10" width="60" height="20" rx="4" />
      <path className="fh-sky-dim" d="M98 48h108" />
      {CHECKLIST.map((label, i) => <g key={label}>
        <rect className="fh-sky-ln" x="98" y={66 + i * 32} width="16" height="16" rx="3" />
        <path className="fh-sky-tick" d={`M101 ${75 + i * 32}l4 4 7-9`} style={{ animationDelay: `${i * .35}s` }} pathLength={1} />
        <text className="fh-sky-tx" x="124" y={78 + i * 32}>{label}</text>
        <path className="fh-sky-dim" d={`M124 ${86 + i * 32}h${70 - i * 8}`} />
      </g>)}
    </g>
    {/* Outer g holds the tilt; the CSS bob on the inner g would otherwise replace it. */}
    <g transform="rotate(32 262 120)"><g className="fh-sky-pencil">
      <rect className="fh-sky-ln fh-sky-paper" x="254" y="44" width="16" height="118" rx="2" />
      <path className="fh-sky-ln" d="M254 162l8 22 8-22M254 62h16" />
      <path className="fh-scene-accf" d="M259 176l3 8 3-8Z" />
    </g></g>
  </svg>;
}

/** One coin seen from the side: rim band plus top face, centred on its top face. */
function Coin({ cx, cy }: { cx: number; cy: number }) {
  return <g>
    <path className="fh-scene-accf fh-scene-ln" d={`M${cx - 16} ${cy}v5a16 4.5 0 0 0 32 0v-5`} />
    <ellipse className="fh-scene-coin fh-scene-ln" cx={cx} cy={cy} rx="16" ry="4.5" />
  </g>;
}
