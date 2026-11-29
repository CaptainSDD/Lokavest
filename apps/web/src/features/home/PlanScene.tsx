import foxMascot from './fox-mascot.png';

/**
 * Decorative storefront for the plan detail page, drawn in the landing's line style: the plan's
 * own name on the sign, two growing coin stacks beside it, the mascot peeking in.
 */
export function PlanScene({ name }: { name: string }) {
  const sign = name.length > 16 ? `${name.slice(0, 15)}…` : name;
  const stripes = Array.from({ length: 8 }, (_, k) => k);
  return <div className="fh-scene" aria-hidden="true">
    <svg viewBox="0 0 320 220" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path className="fh-scene-dim" d="M12 196H308" />
      <rect className="fh-scene-ln fh-scene-wall" x="56" y="92" width="176" height="104" />
      {stripes.map((k) => <rect key={k} className={k % 2 ? 'fh-scene-soft' : 'fh-scene-brand'} x={56 + k * 22} y="92" width="22" height="22" />)}
      <path className="fh-scene-ln" d="M46 92H242L232 114H56Z" />
      <path className="fh-scene-dim" d="M104 80v12M184 80v12" />
      <rect className="fh-scene-ln fh-scene-sign" x="84" y="54" width="120" height="26" rx="3" />
      <text className="fh-scene-tx" x="144" y="71" textAnchor="middle">{sign.toUpperCase()}</text>
      <rect className="fh-scene-ln" x="70" y="128" width="88" height="50" rx="2" />
      <path className="fh-scene-dim" d="M114 128v50M70 153h88" />
      <rect className="fh-scene-ln" x="176" y="128" width="40" height="68" />
      <circle className="fh-scene-ln" cx="207" cy="164" r="1.8" />
      <rect className="fh-scene-accf" x="181" y="136" width="30" height="13" rx="2" />
      <text className="fh-scene-tx is-ink" x="196" y="145.5" textAnchor="middle">BUKA</text>
      {[0, 1, 2].map((k) => <Coin key={`a${k}`} cx={264} cy={188 - k * 9} />)}
      {[0, 1, 2, 3, 4].map((k) => <Coin key={`b${k}`} cx={298} cy={188 - k * 9} />)}
      <g className="fh-scene-drop"><Coin cx={298} cy={136} /></g>
    </svg>
    <img className="fh-scene-fox" src={foxMascot} width="640" height="570" alt="" />
  </div>;
}

const CHECKLIST = ['LOKASI', 'PENJUALAN', 'BIAYA', 'MODAL'];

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
