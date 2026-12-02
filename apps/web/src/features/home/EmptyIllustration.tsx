/**
 * The mascot for the "no plans yet" page: the same fox as the logo (same colours and face shapes), redrawn so it can change
 * pose. Here it peeks over a blank plan sheet marked with a plus, smiling and glancing toward the button, and three plants
 * grow beside it from sprout to flower, the way a plan grows. Decorative: the text beside it says everything.
 */
export default function EmptyIllustration() {
  const ink = '#1B3769';
  return <svg className="fh-empty-art" viewBox="0 0 640 300" role="presentation" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="ei-fur" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFB800" /><stop offset="1" stopColor="#FF8A00" /></linearGradient>
      <linearGradient id="ei-ear" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFBE2E" /><stop offset="1" stopColor="#FF8A00" /></linearGradient>
      <linearGradient id="ei-inner" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFDDB8" /><stop offset="1" stopColor="#FFC596" /></linearGradient>
      <linearGradient id="ei-muzzle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFBF1" /><stop offset="1" stopColor="#FFE9CC" /></linearGradient>
      <linearGradient id="ei-pupil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5A281C" /><stop offset="1" stopColor="#2A130B" /></linearGradient>
      <linearGradient id="ei-petal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F7C25A" /><stop offset="1" stopColor="#E3A13B" /></linearGradient>
    </defs>

    {/* Ground, broken where the stems stand, like a line drawing. */}
    <g stroke={ink} strokeWidth="1.6" strokeLinecap="round" opacity=".55">
      <path d="M26 262H150M162 262H262M378 262H470M482 262H614" />
    </g>

    {/* Plants, small to tall: a sprout, a bud, then (right of the fox) a flower and a new sprout. */}
    <g fill="#FFFFFF" stroke={ink} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M70 262V222" fill="none" />
      <path d="M70 232C54 230 48 216 54 204C68 207 74 220 70 232Z" />
      <path d="M156 262C156 236 160 214 156 190" fill="none" />
      <path d="M156 190C144 184 142 166 148 154C154 162 158 162 164 154C170 166 168 184 156 190Z" />
      <path d="M158 240C172 236 178 224 174 214C162 216 156 228 158 240Z" />
      <path d="M476 262C476 222 478 176 476 126" fill="none" />
      <path d="M476 214C458 211 448 199 450 185C466 187 476 199 476 214Z" />
      <path d="M478 190C500 186 514 172 512 158C494 160 480 174 478 190Z" />
      <path d="M560 262V232" fill="none" />
      <path d="M560 240C546 238 540 226 546 216C558 219 564 230 560 240Z" />
    </g>
    <g transform="translate(476 104)">
      {[0, 72, 144, 216, 288].map((angle) => <ellipse key={angle} cx="0" cy="-19" rx="15" ry="21" fill="url(#ei-petal)" stroke={ink} strokeWidth="1.4" transform={`rotate(${angle})`} />)}
      <circle r="12" fill={ink} /><circle cx="-3" cy="-3" r="3.2" fill="#FFF8E8" />
    </g>

    {/* Sparkles around the fox. */}
    <g fill="#E3A13B">
      <path d="M214 74l4 11 11 4-11 4-4 11-4-11-11-4 11-4z" />
      <path d="M432 58l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
      <circle cx="446" cy="108" r="3" /><circle cx="204" cy="118" r="2.5" />
    </g>

    {/* The fox: same shapes as the logo, tilted a little. */}
    <g transform="translate(224 20) scale(.3) rotate(-6 320 300)">
      <g transform="translate(640 0) scale(-1 1)">
        <path d="M70 300C58 190 66 90 100 42C118 22 148 28 172 46C210 74 245 125 268 180Z" fill="url(#ei-ear)" />
        <path d="M108 270C98 190 104 110 128 70C140 62 160 70 180 88C206 112 228 150 242 190Z" fill="url(#ei-inner)" />
      </g>
      <path d="M70 300C58 190 66 90 100 42C118 22 148 28 172 46C210 74 245 125 268 180Z" fill="url(#ei-ear)" />
      <path d="M108 270C98 190 104 110 128 70C140 62 160 70 180 88C206 112 228 150 242 190Z" fill="url(#ei-inner)" />
      <path d="M22 322C30 312 50 314 66 322C90 250 190 160 320 160C450 160 548 250 574 322C590 314 610 312 618 322C610 440 500 552 320 552C140 552 30 440 22 322Z" fill="url(#ei-fur)" />
      <path d="M232 178C260 205 340 215 392 185C400 150 380 110 340 98C322 94 312 100 316 112C330 118 344 140 322 152C290 168 255 170 232 178Z" fill="#FFD54A" />
      <path d="M86 395C120 372 200 372 250 395C290 405 350 405 390 395C440 372 520 372 554 395C540 470 440 548 320 548C200 548 100 470 86 395Z" fill="url(#ei-muzzle)" />
      {/* Eyes glance down and to the right, toward the button. */}
      <ellipse cx="220" cy="335" rx="80" ry="92" fill="#FFFEF8" /><ellipse cx="420" cy="335" rx="80" ry="92" fill="#FFFEF8" />
      <ellipse cx="248" cy="352" rx="46" ry="58" fill="url(#ei-pupil)" /><ellipse cx="448" cy="352" rx="46" ry="58" fill="url(#ei-pupil)" />
      <circle cx="262" cy="330" r="14" fill="#FFFEF8" /><circle cx="462" cy="330" r="14" fill="#FFFEF8" />
      <circle cx="236" cy="376" r="6" fill="#FFFEF8" opacity=".8" /><circle cx="436" cy="376" r="6" fill="#FFFEF8" opacity=".8" />
      {/* Raised brows: curious and eager. */}
      <path d="M150 238Q210 200 276 232M364 232Q430 200 490 238" fill="none" stroke="#D66A00" strokeWidth="13" strokeLinecap="round" />
      <ellipse cx="320" cy="408" rx="30" ry="20" fill="#4A2118" />
      <path d="M284 438Q320 482 356 438Z" fill="#5B2A1E" stroke="#5B2A1E" strokeWidth="6" strokeLinejoin="round" />
      <path d="M300 456Q320 470 340 456Q320 446 300 456Z" fill="#F08A8A" />
      <ellipse cx="128" cy="440" rx="30" ry="18" fill="#FF8A8A" opacity=".35" /><ellipse cx="512" cy="440" rx="30" ry="18" fill="#FF8A8A" opacity=".35" />
    </g>

    {/* The blank plan sheet it holds, with a plus: the first plan is still to be made. */}
    <g transform="rotate(-3 320 222)">
      <rect x="266" y="176" width="108" height="86" rx="9" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
      <rect x="278" y="188" width="84" height="62" rx="6" fill="none" stroke={ink} strokeWidth="1.2" strokeDasharray="4 4" opacity=".45" />
      <circle cx="320" cy="219" r="15" fill={ink} />
      <path d="M320 211v16M312 219h16" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="270" cy="180" rx="17" ry="12" fill="url(#ei-fur)" /><ellipse cx="370" cy="180" rx="17" ry="12" fill="url(#ei-fur)" />
      <path d="M262 184q4 5 9 4M364 188q5 1 9-4" fill="none" stroke="#D66A00" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  </svg>;
}
