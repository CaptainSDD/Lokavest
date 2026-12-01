import { useEffect, useState, type CSSProperties } from 'react';
import { CATEGORY_OPTIONS } from './finance-plan';
import { ShopBody, ShopDefs } from './ShopBody';
import './entry-visual.css';

/** Matches the exit animation in entry-visual.css. */
const LEAVE_MS = 220;

/**
 * The new-plan page's companion visual: a static storefront whose sign reads the business name and type as they are typed.
 * The shop changes with the business type: the board lifts off and the old building sinks away, then the new ones arrive.
 * Illustrative only; no data. It sits in its own inner card: beside the form on desktop, under it on narrower screens.
 */
function signSize(name: string) {
  const n = name.length;
  return n <= 9 ? 1.9 : n <= 14 ? 1.5 : n <= 22 ? 1.2 : 1;
}

/** `editing`: the name field has focus, so the sign shows a typing caret; clicking the sign calls `onEdit` (focus the field). */
export function EntryVisual({ name = '', category, editing = false, onEdit }: { name?: string; category?: string; editing?: boolean; onEdit?: () => void }) {
  const label = name.trim();
  const type = CATEGORY_OPTIONS.find((option) => option.label === category)?.value;
  const [shown, setShown] = useState(type);
  const leaving = shown !== type;
  useEffect(() => {
    if (!leaving) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setShown(type), still ? 0 : LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [type, leaving]);
  // While the old shop leaves, its board still carries the old type.
  const shownLabel = CATEGORY_OPTIONS.find((option) => option.value === shown)?.label;
  const motion = leaving ? ' is-leaving' : '';
  return <div className="fh-entry-visual" aria-hidden="true">
    <div className="fev-shop">
      <svg viewBox="0 0 220 190" width="100%">
        <ShopDefs />
        {/* Ground: a wide soft shadow, then a tight dark contact shadow, both pushed right (light from the top left). */}
        <ellipse cx="118" cy="178" rx="108" ry="9" fill="#1B3769" opacity=".2" filter="url(#fev-blur)" />
        <ellipse cx="112" cy="174" rx="98" ry="3.6" fill="#0f2147" opacity=".38" filter="url(#fev-blur-s)" />
        <g key={shown ?? 'empty'} className={`fev-body${motion}`}>
          <ShopBody type={shown} />
        </g>
      </svg>
      {/* Board and lettering share one layer, so they lift off and drop back together. */}
      <div key={shown ?? 'empty'} className={`fev-board${motion}`}>
        <svg viewBox="0 0 220 190" width="100%">
          <rect x="24" y="17" width="172" height="48" rx="7" fill="#0f2147" opacity=".28" filter="url(#fev-blur-s)" />
          <rect x="24" y="14" width="172" height="48" rx="7" fill="#1B3769" stroke="#F6F8FB" strokeWidth="3" />
          <path d="M31 16.5h158" stroke="#fff" strokeOpacity=".22" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <div className={`fev-sign${editing ? ' is-typing' : ''}`} onClick={onEdit}>
          <strong className={label ? '' : 'is-empty'} style={{ '--fev-size': signSize(label || 'Nama usahamu') } as CSSProperties}>{label || 'Nama usahamu'}</strong>
          {shownLabel && <span>{shownLabel}</span>}
        </div>
      </div>
    </div>
  </div>;
}
