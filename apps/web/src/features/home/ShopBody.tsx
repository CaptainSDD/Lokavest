import type { BusinessType } from '@framing/scoring';
import type { ReactNode } from 'react';

/** The building under the EntryVisual sign: same wall and window frame; roof, display, door and prop change per business type. */
const STRIPES = Array.from({ length: 8 }, (_, i) => i);
const SCALLOPS = Array.from({ length: 16 }, () => ' q6.125 9 12.25 0').join('');

export function ShopBody({ type }: { type?: BusinessType }) {
  return <>
    <rect x="16" y="164" width="188" height="8" fill="url(#fev-ground)" />
    <rect x="16" y="70" width="188" height="102" rx="4" fill="url(#fev-wall)" />
    <g clipPath="url(#fev-wallclip)">
      <rect x="16" y="82" width="188" height="22" fill="url(#fev-cast)" />
      <rect x="196" y="70" width="8" height="102" fill="#1B3769" opacity=".08" />
      <rect x="16" y="160" width="188" height="4" fill="#1B3769" opacity=".1" />
    </g>
    <g className="fev-roof"><Roof type={type} /></g>
    <Window type={type} />
    <g className="fev-door"><Door type={type} /></g>
    <Extra type={type} />
  </>;
}

/** Gradients, blurs and the wall clip that ShopBody and the sign board refer to. One storefront per page. */
export function ShopDefs() {
  return <defs>
    <linearGradient id="fev-wall" x1="0" x2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".7" stopColor="#F2F6FB" /><stop offset="1" stopColor="#DCE6F2" /></linearGradient>
    <linearGradient id="fev-cast" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1B3769" stopOpacity=".34" /><stop offset="1" stopColor="#1B3769" stopOpacity="0" /></linearGradient>
    <linearGradient id="fev-awn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#7a4a00" stopOpacity=".26" /></linearGradient>
    <linearGradient id="fev-door" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#2a4a82" /><stop offset="1" stopColor="#16305f" /></linearGradient>
    <linearGradient id="fev-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E8F0FA" /><stop offset="1" stopColor="#C4D5EA" /></linearGradient>
    <linearGradient id="fev-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D7E3F0" /><stop offset="1" stopColor="#BFD0E4" /></linearGradient>
    <filter id="fev-blur" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="4" /></filter>
    <filter id="fev-blur-s" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="1.6" /></filter>
    <clipPath id="fev-wallclip"><rect x="16" y="70" width="188" height="102" rx="4" /></clipPath>
  </defs>;
}

/** Striped cloth awning with a scalloped hem: the neutral shop, the coffee stall and the laundry. */
function Awning({ color }: { color: string }) {
  return <>
    {STRIPES.map((i) => <polygon key={i} points={`${20 + i * 22.5},60 ${42.5 + i * 22.5},60 ${36.5 + i * 24.5},84 ${12 + i * 24.5},84`} fill={i % 2 ? '#F6F8FB' : color} />)}
    <path d={`M12 84${SCALLOPS}`} fill={color} />
    <polygon points="20,60 200,60 208,84 12,84" fill="url(#fev-awn)" />
    <rect x="26" y="60" width="168" height="7" fill="url(#fev-cast)" />
    <path d={`M12 87.5${SCALLOPS}`} fill="none" stroke="#1B3769" strokeOpacity=".18" strokeWidth="2" />
  </>;
}

/** Each roof sits between y 60 (under the sign board) and about y 94. */
function Roof({ type }: { type?: BusinessType }): ReactNode {
  switch (type) {
    case 'food': return <>
      {/* clay tiles, as on a warung */}
      <polygon points="26,60 194,60 212,88 8,88" fill="#B8472F" />
      <clipPath id="fev-tileclip"><polygon points="26,60 194,60 212,88 8,88" /></clipPath>
      <g clipPath="url(#fev-tileclip)">{[67, 75, 83].map((y, row) => <path key={y} d={`M${21 - row * 5} ${y}${Array.from({ length: 15 + row }, () => ' q6 6 12 0').join('')}`} fill="none" stroke="#8F2F17" strokeWidth="1.6" />)}</g>
      <polygon points="26,60 194,60 212,88 8,88" fill="url(#fev-awn)" />
      <rect x="8" y="88" width="204" height="5" rx="1.5" fill="#6E4326" />
    </>;
    case 'stationery': return <>
      {/* a giant pencil as the fascia */}
      <rect x="12" y="63" width="36" height="22" rx="6" fill="#E58C9F" /><rect x="30" y="63" width="12" height="22" fill="#C4D5EA" /><path d="M34 63v22M38 63v22" stroke="#7C93B8" strokeWidth="1.2" />
      <rect x="42" y="63" width="136" height="22" fill="#E3A13B" /><rect x="42" y="70" width="136" height="7" fill="#F7C873" />
      <polygon points="178,63 208,74 178,85" fill="#EFD3AC" /><polygon points="197,70 208,74 197,78" fill="#142033" />
      <rect x="12" y="81" width="166" height="4" fill="#1B3769" opacity=".18" />
    </>;
    case 'minimarket': return <>
      {/* flat lit fascia with colour bands */}
      <rect x="10" y="61" width="200" height="27" rx="4" fill="#fff" stroke="#C4D5EA" />
      <rect x="10" y="66" width="200" height="7" fill="#D65C41" /><rect x="10" y="73" width="200" height="5" fill="#E3A13B" /><rect x="10" y="78" width="200" height="4" fill="#1F8A70" />
      <rect x="10" y="88" width="200" height="3" fill="#1B3769" opacity=".22" />
    </>;
    case 'salon': return <>
      {/* a row of domed canopies */}
      {[0, 1, 2, 3, 4].map((i) => { const x = 12 + i * 39.2; return <g key={i}>
        <path d={`M${x} 86C${x} 54 ${x + 39.2} 54 ${x + 39.2} 86q-9.8 6-19.6 0q-9.8 6-19.6 0z`} fill={i % 2 ? '#E7B3CD' : '#B05C86'} />
        <path d={`M${x + 9} 80q2-13 11-17`} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="2.5" strokeLinecap="round" />
      </g>; })}
    </>;
    case 'pharmacy': return <>
      {/* clean flat roof with crosses */}
      <rect x="10" y="61" width="200" height="25" rx="3" fill="#1F8A70" />
      <rect x="10" y="81" width="200" height="2.5" fill="#fff" opacity=".8" />
      {[28, 68, 108, 148, 188].map((x) => <path key={x} d={`M${x} 64h5v4.5h4.5v5h-4.5v4.5h-5v-4.5h-4.5v-5h4.5z`} fill="#fff" />)}
      <rect x="10" y="86" width="200" height="4" fill="#1B3769" opacity=".22" />
    </>;
    default: return <Awning color={type === 'beverages' ? '#8A5A3B' : type === 'laundry' ? '#3E7CB8' : '#E3A13B'} />;
  }
}

/** Recessed window frame with the type's display inside (x 28-114, y 102-160). */
function Window({ type }: { type?: BusinessType }) {
  return <>
    <rect x="28" y="102" width="86" height="58" rx="3" fill="url(#fev-glass)" stroke="#1B3769" strokeWidth="2.5" />
    <rect x="30.5" y="104.5" width="81" height="7" fill="#1B3769" opacity=".16" />
    <rect x="30.5" y="104.5" width="5" height="53" fill="#1B3769" opacity=".1" />
    <path d="M40 158 L62 104 H74 L52 158Z M80 158 L98 114 H104 L88 158Z" fill="#fff" opacity=".4" />
    <g className="fev-prop"><Display type={type} /></g>
    <rect x="24" y="159" width="94" height="4" rx="1" fill="#1B3769" opacity=".25" />
  </>;
}

function Box({ x, y, w, h, fill }: { x: number; y: number; w: number; h: number; fill: string }) {
  return <><rect x={x} y={y} width={w} height={h} rx="1.5" fill={fill} /><rect x={x} y={y} width={w} height="2.5" rx="1" fill="#fff" opacity=".35" /></>;
}

function Steam({ x, y, delay = 0 }: { x: number; y: number; delay?: number }) {
  return <path className="fev-steam" style={{ animationDelay: `${delay}s` }} d={`M${x} ${y}q4 -4 0 -8q-4 -4 0 -8`} fill="none" stroke="#7C93B8" strokeWidth="1.8" strokeLinecap="round" />;
}

function Display({ type }: { type?: BusinessType }): ReactNode {
  switch (type) {
    case 'beverages': return <>
      <rect x="31" y="145" width="80" height="13" fill="#8A5A3B" /><rect x="31" y="145" width="80" height="3" fill="#B98A64" />
      {/* espresso machine */}
      <rect x="38" y="122" width="28" height="23" rx="3" fill="#1B3769" /><rect x="42" y="126" width="20" height="6" rx="1" fill="#D7E3F0" /><rect x="48" y="135" width="8" height="4" fill="#C4D5EA" />
      <path d="M78 130h18v9a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6z" fill="#fff" stroke="#8A5A3B" strokeWidth="2" /><path d="M96 133h3a4 4 0 0 1 0 8h-3" fill="none" stroke="#8A5A3B" strokeWidth="2" />
      <Steam x={83} y={126} /><Steam x={91} y={126} delay={0.7} />
    </>;
    case 'food': return <>
      <rect x="31" y="146" width="80" height="12" fill="#C4D5EA" />
      <path d="M36 134h28a14 12 0 0 1-28 0z" fill="#D65C41" /><ellipse cx="50" cy="134" rx="14" ry="3" fill="#F7C873" />
      <path d="M54 133l14-14M58 134l14-12" stroke="#8A5A3B" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="76" y="128" width="28" height="18" rx="3" fill="#7C93B8" /><rect x="73" y="125" width="34" height="5" rx="2" fill="#1B3769" /><circle cx="90" cy="123" r="2.5" fill="#1B3769" />
      <Steam x={45} y={128} /><Steam x={86} y={118} delay={0.9} />
    </>;
    case 'laundry': return <>
      {[34, 73].map((x) => <g key={x}>
        <rect x={x} y="117" width="35" height="41" rx="3" fill="#fff" stroke="#1B3769" strokeWidth="1.8" />
        <rect x={x + 4} y="120.5" width="12" height="4" rx="1" fill="#D7E3F0" /><circle cx={x + 27} cy="122.5" r="2" fill="#E3A13B" />
        <circle cx={x + 17.5} cy="142" r="12" fill="#C4D5EA" stroke="#1B3769" strokeWidth="2" />
        <g className="fev-spin"><circle cx={x + 17.5} cy="142" r="8.5" fill="none" /><path d={`M${x + 11} 142a6.5 6.5 0 0 1 13 0q-3 3-6.5 0t-6.5 0z`} fill="#3E7CB8" /><circle cx={x + 20} cy="147" r="2.2" fill="#E3A13B" /></g>
      </g>)}
    </>;
    case 'stationery': return <>
      <path d="M31 131h80" stroke="#1B3769" strokeWidth="2" />
      {[[37, 8, '#D65C41'], [46, 7, '#E3A13B'], [54, 9, '#1F8A70'], [64, 7, '#3E7CB8']].map(([x, w, c]) => <Box key={x} x={Number(x)} y={113} w={Number(w)} h={18} fill={String(c)} />)}
      <path d="M86 131l3-18 4-4 4 4-3 18z" fill="#E3A13B" /><path d="M89 113l4-4 4 4z" fill="#1B3769" />
      {/* photocopier */}
      <rect x="42" y="140" width="42" height="18" rx="2" fill="#1B3769" /><rect x="40" y="136" width="46" height="5" rx="2" fill="#7C93B8" /><rect x="50" y="145" width="26" height="6" fill="#fff" /><circle cx="79" cy="154" r="1.5" fill="#E3A13B" />
    </>;
    case 'minimarket': return <>
      <path d="M31 128h80M31 146h80" stroke="#1B3769" strokeWidth="2" />
      {['#D65C41', '#E3A13B', '#1F8A70', '#3E7CB8', '#D65C41', '#E3A13B'].map((c, i) => <Box key={i} x={36 + i * 12.5} y={i % 2 ? 116 : 113} w={9} h={i % 2 ? 11 : 14} fill={c} />)}
      {['#1F8A70', '#3E7CB8', '#E3A13B', '#D65C41', '#1B3769', '#1F8A70'].map((c, i) => <Box key={i} x={36 + i * 12.5} y={i % 2 ? 133 : 136} w={9} h={i % 2 ? 12 : 9} fill={c} />)}
      <path d="M48 150h30l-4 8H52z" fill="#E3A13B" /><path d="M55 150q8-10 16 0" fill="none" stroke="#1B3769" strokeWidth="1.8" />
    </>;
    case 'salon': return <>
      <ellipse cx="52" cy="128" rx="13" ry="17" fill="#EAF4FF" stroke="#B05C86" strokeWidth="2.5" /><path d="M46 138l10-24" stroke="#fff" strokeWidth="3" opacity=".8" />
      <rect x="76" y="120" width="16" height="24" rx="5" fill="#1B3769" /><rect x="71" y="140" width="28" height="8" rx="3" fill="#B05C86" /><rect x="83" y="148" width="4" height="7" fill="#7C93B8" /><rect x="76" y="154" width="18" height="4" rx="2" fill="#1B3769" />
      <g stroke="#1B3769" strokeWidth="1.6" fill="none"><circle cx="41" cy="153" r="3" /><circle cx="49" cy="153" r="3" /><path d="M43 151l16-6M47 151l-12-6" /></g>
    </>;
    case 'pharmacy': return <>
      <path d="M31 130h80" stroke="#1B3769" strokeWidth="2" />
      {[38, 56, 74, 92].map((x, i) => <g key={x}><rect x={x + 3} y="113" width="7" height="4" fill="#1B3769" /><Box x={x} y={116} w={13} h={14} fill={i % 2 ? '#1F8A70' : '#E3A13B'} /><rect x={x + 3} y="121" width="7" height="5" fill="#fff" /></g>)}
      <rect x="46" y="137" width="50" height="21" rx="2" fill="#fff" stroke="#1F8A70" strokeWidth="2" />
      <path d="M68 141h6v4h4v6h-4v4h-6v-4h-4v-6h4z" fill="#1F8A70" />
    </>;
    default: return <>
      <path d="M71 102v58M28 131h86" stroke="#1B3769" strokeWidth="2" />
      <Box x={38} y={116} w={14} h={15} fill="#E3A13B" /><Box x={58} y={120} w={12} h={11} fill="#1B3769" /><Box x={80} y={112} w={16} h={19} fill="#E3A13B" />
    </>;
  }
}

/** Doorway x 132-186, y 102-170: one door per type, all standing on the same step. */
function Door({ type }: { type?: BusinessType }) {
  return <>
    <DoorLeaf type={type} />
    <rect x="132" y="165" width="54" height="5" fill="#0f2147" opacity=".28" />
    <path d="M130 172 L190 172 L196 176 L126 176Z" fill="#1B3769" opacity=".16" />
  </>;
}

function Knob({ x, y }: { x: number; y: number }) {
  return <><circle cx={x} cy={y} r="2.4" fill="#E3A13B" /><circle cx={x - 0.7} cy={y - 0.7} r=".8" fill="#fff" opacity=".8" /></>;
}

function DoorLeaf({ type }: { type?: BusinessType }): ReactNode {
  switch (type) {
    case 'beverages': return <>
      {/* arched wooden door with a round window */}
      <path d="M132 170V122a27 21 0 0 1 54 0v48z" fill="#6E4326" />
      <path d="M136 170V123a23 18 0 0 1 46 0v47z" fill="#8A5A3B" />
      <path d="M147.5 108v62M159 105v65M170.5 108v62" stroke="#6E4326" strokeWidth="1.4" />
      <circle cx="159" cy="124" r="12" fill="url(#fev-glass)" stroke="#E3A13B" strokeWidth="2.5" /><path d="M159 112v24M147 124h24" stroke="#E3A13B" strokeWidth="1.5" />
      <Knob x={176} y={146} />
    </>;
    case 'food': return <>
      {/* ordinary wooden door with a window and an open tag */}
      <rect x="132" y="102" width="54" height="68" rx="3" fill="#6E4326" />
      <rect x="136" y="106" width="46" height="64" rx="2" fill="#8A5A3B" />
      <rect x="141" y="111" width="36" height="30" rx="2" fill="url(#fev-glass)" />
      <path d="M145 141l11-30h7l-11 30z" fill="#fff" opacity=".45" />
      <rect x="147" y="119" width="24" height="9" rx="2" fill="#D65C41" /><path d="M151 123.5h16" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="141" y="147" width="36" height="14" rx="2" fill="none" stroke="#6E4326" strokeWidth="1.6" />
      <Knob x={177} y={144} />
    </>;
    case 'laundry': return <>
      {/* ordinary glass door */}
      <rect x="132" y="102" width="54" height="68" rx="3" fill="#3E7CB8" />
      <rect x="137" y="107" width="44" height="58" rx="2" fill="url(#fev-glass)" />
      <path d="M143 165l17-58h9l-17 58z" fill="#fff" opacity=".45" />
      <rect x="137" y="140" width="44" height="3" fill="#3E7CB8" />
      <rect x="172" y="128" width="3.5" height="18" rx="1.75" fill="#1B3769" />
    </>;
    case 'stationery': return <>
      {/* two leaves with small panes */}
      <rect x="132" y="102" width="54" height="68" rx="2" fill="#1B3769" />
      {[136, 161].map((x) => <g key={x}>
        {[107, 124, 141].map((y) => <g key={y}><rect x={x} y={y} width="9.5" height="14" fill="url(#fev-glass)" /><rect x={x + 11.5} y={y} width="9.5" height="14" fill="url(#fev-glass)" /></g>)}
      </g>)}
      <path d="M159 102v68" stroke="#E3A13B" strokeWidth="2" />
      <Knob x={154.5} y={160} /><Knob x={163.5} y={160} />
    </>;
    case 'minimarket': return <>
      {/* automatic sliding glass doors */}
      <rect x="132" y="102" width="54" height="68" rx="2" fill="#7C93B8" />
      <rect x="135" y="108" width="48" height="62" fill="#16305f" />
      <path d="M140 150h38M140 130h38" stroke="#E3A13B" strokeWidth="2" opacity=".6" />
      <clipPath id="fev-doorclip"><rect x="135" y="108" width="48" height="62" /></clipPath>
      <g clipPath="url(#fev-doorclip)">{[135, 159].map((x, i) => <g key={x} className={i ? 'fev-slide is-right' : 'fev-slide'}>
        <rect x={x} y="108" width="24" height="62" fill="url(#fev-glass)" stroke="#7C93B8" strokeWidth="1.5" />
        <path d={`M${x + 4} 150l9-36h5l-9 36z`} fill="#fff" opacity=".5" /><rect x={x} y="138" width="24" height="5" fill="#D65C41" />
      </g>)}</g>
      <rect x="152" y="103.5" width="14" height="3" rx="1.5" fill="#142033" /><circle cx="159" cy="105" r="1" fill="#E3A13B" />
    </>;
    case 'salon': return <>
      {/* tall arched glass door with a drawn drape */}
      <path d="M132 170V128a27 27 0 0 1 54 0v42z" fill="#B05C86" />
      <path d="M137 165V128a22 22 0 0 1 44 0v37z" fill="url(#fev-glass)" />
      <path d="M137 128a22 22 0 0 1 22-22q-4 28-22 40zM181 128a22 22 0 0 0-22-22q4 28 22 40z" fill="#E7B3CD" />
      <path d="M150 165l14-40h6l-14 40z" fill="#fff" opacity=".45" />
      <rect x="173" y="138" width="3.5" height="16" rx="1.75" fill="#E3A13B" />
    </>;
    case 'pharmacy': return <>
      {/* white clinic door with a cross and a push bar */}
      <rect x="132" y="102" width="54" height="68" rx="3" fill="#1F8A70" />
      <rect x="136" y="106" width="46" height="64" rx="2" fill="#fff" />
      <rect x="140" y="110" width="38" height="52" rx="2" fill="url(#fev-glass)" />
      <path d="M144 158l14-44h8l-14 44z" fill="#fff" opacity=".45" />
      <circle cx="159" cy="126" r="9" fill="#fff" /><path d="M156.5 120h5v3.5h3.5v5h-3.5v3.5h-5v-3.5h-3.5v-5h3.5z" fill="#1F8A70" />
      <rect x="141" y="143" width="36" height="4" rx="2" fill="#7C93B8" />
    </>;
    default: return <>
      <rect x="132" y="102" width="54" height="68" rx="3" fill="url(#fev-door)" />
      <rect x="132" y="102" width="54" height="5" rx="2" fill="#0f2147" opacity=".35" />
      <rect x="139" y="109" width="40" height="34" rx="2" fill="url(#fev-glass)" />
      <rect x="139" y="109" width="40" height="5" fill="#1B3769" opacity=".14" />
      <path d="M144 143 L158 109 H166 L152 143Z" fill="#fff" opacity=".45" />
      <rect x="143" y="148" width="32" height="10" rx="2" fill="#E3A13B" />
      <rect x="143" y="148" width="32" height="3" rx="1.5" fill="#fff" opacity=".35" />
      <Knob x={178} y={140} />
    </>;
  }
}

/** One object outside or beside the door that makes the type readable at a glance. */
function Extra({ type }: { type?: BusinessType }): ReactNode {
  switch (type) {
    case 'beverages': return <g className="fev-prop"><rect x="117" y="148" width="14" height="3" rx="1.5" fill="#8A5A3B" /><path d="M124 151v19M119 171h10" stroke="#8A5A3B" strokeWidth="2" /><rect x="121" y="141" width="6" height="7" rx="1" fill="#fff" stroke="#8A5A3B" strokeWidth="1.2" /></g>;
    case 'food': return <g className="fev-prop"><path d="M123 92v6" stroke="#1B3769" strokeWidth="1.5" /><ellipse cx="123" cy="106" rx="7" ry="9" fill="#D65C41" /><path d="M119 98h8M119 114h8" stroke="#E3A13B" strokeWidth="2.5" /></g>;
    case 'laundry': return <g className="fev-prop"><path d="M113 158h22l-3 14h-16z" fill="#E3A13B" /><path d="M115 158q4-9 10-3q6-7 8 3z" fill="#3E7CB8" /><path d="M118 163h12M119 168h10" stroke="#fff" strokeWidth="1.4" /></g>;
    case 'stationery': return <g className="fev-prop"><rect x="115" y="156" width="18" height="16" rx="1" fill="#fff" stroke="#1B3769" strokeWidth="1.5" /><path d="M118 161h12M118 165h12M118 169h8" stroke="#7C93B8" strokeWidth="1.3" /></g>;
    case 'minimarket': return <g className="fev-prop"><rect x="188" y="150" width="20" height="22" rx="2" fill="#D65C41" /><rect x="191" y="154" width="14" height="10" rx="1" fill="#EAF4FF" /></g>;
    case 'salon': return <g className="fev-prop">
      <clipPath id="fev-poleclip"><rect x="192" y="108" width="12" height="40" /></clipPath>
      <rect x="192" y="108" width="12" height="40" fill="#fff" />
      <g clipPath="url(#fev-poleclip)"><g className="fev-pole">{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M192 ${112 + i * 12}l12 -8v5l-12 8z`} fill={i % 2 ? '#3E7CB8' : '#D65C41'} />)}</g></g>
      <rect x="190" y="103" width="16" height="6" rx="2" fill="#1B3769" /><rect x="190" y="147" width="16" height="6" rx="2" fill="#1B3769" />
    </g>;
    case 'pharmacy': return <g className="fev-prop"><circle cx="198" cy="116" r="13" fill="#fff" stroke="#1F8A70" strokeWidth="2.5" /><path d="M195 108h6v5h5v6h-5v5h-6v-5h-5v-6h5z" fill="#1F8A70" /></g>;
    default: return null;
  }
}
