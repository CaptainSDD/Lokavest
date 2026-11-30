import './entry-visual.css';

/**
 * The new-plan page's companion visual: a static storefront whose sign reads the business name and type as they are typed.
 * Illustrative only; no data. It sits in its own inner card inside the form card.
 */
const STRIPES = Array.from({ length: 8 }, (_, i) => i);
const SCALLOPS = Array.from({ length: 16 });

function signSize(name: string) {
  const n = name.length;
  return n <= 9 ? '1.9rem' : n <= 14 ? '1.5rem' : n <= 22 ? '1.2rem' : '1rem';
}

export function EntryVisual({ name = '', category }: { name?: string; category?: string }) {
  const label = name.trim();
  return <div className="fh-entry-visual" aria-hidden="true">
    <div className="fev-shop">
      <svg viewBox="0 0 220 190" width="100%">
        <defs>
          <linearGradient id="fev-wall" x1="0" x2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".7" stopColor="#F2F6FB" /><stop offset="1" stopColor="#DCE6F2" /></linearGradient>
          <linearGradient id="fev-cast" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1B3769" stopOpacity=".34" /><stop offset="1" stopColor="#1B3769" stopOpacity="0" /></linearGradient>
          <linearGradient id="fev-awn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#7a4a00" stopOpacity=".26" /></linearGradient>
          <linearGradient id="fev-door" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#2a4a82" /><stop offset="1" stopColor="#16305f" /></linearGradient>
          <linearGradient id="fev-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E8F0FA" /><stop offset="1" stopColor="#C4D5EA" /></linearGradient>
          <linearGradient id="fev-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D7E3F0" /><stop offset="1" stopColor="#BFD0E4" /></linearGradient>
          <filter id="fev-blur" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="4" /></filter>
          <filter id="fev-blur-s" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="1.6" /></filter>
          <clipPath id="fev-wallclip"><rect x="16" y="70" width="188" height="102" rx="4" /></clipPath>
        </defs>
        {/* Ground: a wide soft shadow, then a tight dark contact shadow, both pushed right (light from the top left). */}
        <ellipse cx="118" cy="178" rx="108" ry="9" fill="#1B3769" opacity=".2" filter="url(#fev-blur)" />
        <ellipse cx="112" cy="174" rx="98" ry="3.6" fill="#0f2147" opacity=".38" filter="url(#fev-blur-s)" />
        <rect x="16" y="164" width="188" height="8" fill="url(#fev-ground)" />
        <rect x="16" y="70" width="188" height="102" rx="4" fill="url(#fev-wall)" />
        <g clipPath="url(#fev-wallclip)">
          <rect x="16" y="82" width="188" height="22" fill="url(#fev-cast)" />
          <rect x="196" y="70" width="8" height="102" fill="#1B3769" opacity=".08" />
          <rect x="16" y="160" width="188" height="4" fill="#1B3769" opacity=".1" />
        </g>
        <rect x="24" y="17" width="172" height="48" rx="7" fill="#0f2147" opacity=".28" filter="url(#fev-blur-s)" />
        <rect x="24" y="14" width="172" height="48" rx="7" fill="#1B3769" stroke="#F6F8FB" strokeWidth="3" />
        <path d="M31 16.5h158" stroke="#fff" strokeOpacity=".22" strokeWidth="1.6" strokeLinecap="round" />
        {STRIPES.map((i) => <polygon key={i} points={`${20 + i * 22.5},60 ${42.5 + i * 22.5},60 ${36.5 + i * 24.5},84 ${12 + i * 24.5},84`} fill={i % 2 ? '#F6F8FB' : '#E3A13B'} />)}
        <path d={`M12 84${SCALLOPS.map(() => ' q6.125 9 12.25 0').join('')}`} fill="#E3A13B" />
        <path d={`M12 84${SCALLOPS.map(() => ' q6.125 9 12.25 0').join('')} L208 84 L12 84Z`} fill="url(#fev-awn)" opacity=".0" />
        <polygon points="20,60 200,60 208,84 12,84" fill="url(#fev-awn)" />
        <rect x="26" y="60" width="168" height="7" fill="url(#fev-cast)" />
        <path d={`M12 87.5${SCALLOPS.map(() => ' q6.125 9 12.25 0').join('')}`} fill="none" stroke="#1B3769" strokeOpacity=".18" strokeWidth="2" />
        {/* Window: recessed frame, glass with a diagonal reflection, a shadow on the sill and under each item. */}
        <rect x="28" y="102" width="86" height="58" rx="3" fill="url(#fev-glass)" stroke="#1B3769" strokeWidth="2.5" />
        <rect x="30.5" y="104.5" width="81" height="7" fill="#1B3769" opacity=".16" />
        <rect x="30.5" y="104.5" width="5" height="53" fill="#1B3769" opacity=".1" />
        <path d="M40 158 L62 104 H74 L52 158Z M80 158 L98 114 H104 L88 158Z" fill="#fff" opacity=".4" />
        <path d="M71 102v58M28 131h86" stroke="#1B3769" strokeWidth="2" />
        <ellipse cx="45" cy="131.5" rx="9" ry="1.8" fill="#1B3769" opacity=".28" />
        <rect x="38" y="116" width="14" height="15" rx="2" fill="#E3A13B" />
        <rect x="38" y="116" width="14" height="4" rx="2" fill="#fff" opacity=".35" />
        <ellipse cx="64" cy="131.5" rx="7" ry="1.6" fill="#1B3769" opacity=".28" />
        <rect x="58" y="120" width="12" height="11" rx="2" fill="#1B3769" />
        <rect x="58" y="120" width="12" height="3" rx="1.5" fill="#fff" opacity=".25" />
        <ellipse cx="88" cy="131.5" rx="10" ry="1.8" fill="#1B3769" opacity=".28" />
        <rect x="80" y="112" width="16" height="19" rx="2" fill="#E3A13B" opacity=".8" />
        <rect x="80" y="112" width="16" height="5" rx="2" fill="#fff" opacity=".35" />
        <rect x="24" y="159" width="94" height="4" rx="1" fill="#1B3769" opacity=".25" />
        {/* Door: shaded slab, glass with reflection, kick plate, handle highlight. */}
        <rect x="132" y="102" width="54" height="68" rx="3" fill="url(#fev-door)" />
        <rect x="132" y="102" width="54" height="5" rx="2" fill="#0f2147" opacity=".35" />
        <rect x="139" y="109" width="40" height="34" rx="2" fill="url(#fev-glass)" />
        <rect x="139" y="109" width="40" height="5" fill="#1B3769" opacity=".14" />
        <path d="M144 143 L158 109 H166 L152 143Z" fill="#fff" opacity=".45" />
        <rect x="143" y="148" width="32" height="10" rx="2" fill="#E3A13B" />
        <rect x="143" y="148" width="32" height="3" rx="1.5" fill="#fff" opacity=".35" />
        <rect x="132" y="163" width="54" height="7" fill="#0f2147" opacity=".3" />
        <circle cx="178" cy="140" r="2.4" fill="#E3A13B" />
        <circle cx="177.3" cy="139.3" r=".8" fill="#fff" opacity=".8" />
        <path d="M130 172 L190 172 L196 176 L126 176Z" fill="#1B3769" opacity=".16" />
      </svg>
      <div className="fev-sign">
        <strong className={label ? '' : 'is-empty'} style={{ fontSize: signSize(label) }}>{label || 'Nama usahamu'}</strong>
        {category && <span>{category}</span>}
      </div>
    </div>
    <p className="fev-caption">Pilih tempat, hitung penjualan dan biaya, lalu lihat apakah kasnya cukup.</p>
  </div>;
}
