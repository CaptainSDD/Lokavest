import { useEffect, useRef, type CSSProperties, type ReactElement } from 'react';
import { smoothFollow, usePrefersReducedMotion } from './motion';

/**
 * "Cara kerja" as one road instead of a card grid: a street winds down the section and draws
 * itself as you scroll, an amber dot (your plan) travels along it, and each stop lights up when
 * the dot reaches it. One story throughout: a laundry near Simpang Lima, with the same example
 * numbers as the simulator. All scroll work writes attributes directly, no React state per frame.
 */

type Stop = { title: string; line: string; Art: () => ReactElement };

const STOPS: Stop[] = [
  { title: 'Pilih jenis usaha', line: 'Misalnya laundry kiloan. Ada tujuh jenis, dari kedai kopi sampai apotek.', Art: ArtShop },
  { title: 'Tandai lokasinya', line: 'Klik calon tokomu di peta Semarang. Lokavest membaca sekitarnya.', Art: ArtMap },
  { title: 'Perkirakan pembeli', line: 'Dari lokasi itu, kira-kira 12 sampai 28 orang mampir per hari.', Art: ArtWalkers },
  { title: 'Catat biaya', line: 'Mesin, renovasi, sewa. Belum tahu angkanya? Mulai dari angka sementara.', Art: ArtReceipt },
  { title: 'Atur modal', line: 'Berapa dari tabunganmu, berapa pinjaman, dan cicilan per bulannya.', Art: ArtCoins },
  { title: 'Lihat masa depan kas', line: 'Kapan modalmu kembali, dan seberapa aman kasmu di bulan sepi.', Art: ArtChart },
];

const NARROW = 896; // 56rem: below this the road runs straight down the left edge
const SWAY = 34;

export function HowRoad() {
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const street = useRef<SVGPathElement>(null);
  const lane = useRef<SVGPathElement>(null);
  const trail = useRef<SVGPathElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const el = wrap.current;
    if (!el || !svg.current || !street.current || !lane.current || !trail.current || !dot.current) return;
    const svgEl = svg.current, streetEl = street.current, laneEl = lane.current, trailEl = trail.current, dotEl = dot.current;
    let len = 1, frame = 0;
    let stops: { node: HTMLElement; y: number }[] = [];

    const layout = () => {
      const w = el.clientWidth, h = el.clientHeight;
      const narrow = w < NARROW;
      const cx = narrow ? 22 : w / 2;
      const items = [...el.querySelectorAll<HTMLElement>('.lv-stop')];
      const mids = items.map((li, i) => ({ x: narrow ? cx : cx + (i % 2 ? SWAY : -SWAY), y: li.offsetTop + li.offsetHeight / 2 }));
      // The road ends just past the last stop instead of running into the section padding.
      const pts = [{ x: cx, y: 0 }, ...mids, { x: cx, y: Math.min(h, (mids[mids.length - 1]?.y ?? h) + 90) }];
      let d = `M${pts[0]!.x} ${pts[0]!.y}`;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]!, b = pts[i]!, my = (a.y + b.y) / 2;
        d += ` C${a.x} ${my} ${b.x} ${my} ${b.x} ${b.y}`;
      }
      svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
      for (const p of [streetEl, laneEl, trailEl]) p.setAttribute('d', d);
      len = trailEl.getTotalLength() || 1;
      trailEl.style.strokeDasharray = `${len}`;
      stops = items.map((node, i) => ({ node, y: pts[i + 1]!.y }));
      apply();
    };

    // The dot trails the scrollbar a little, so it travels the road instead of teleporting.
    const follow = smoothFollow((p) => {
      trailEl.style.strokeDashoffset = `${len * (1 - p)}`;
      const at = trailEl.getPointAtLength(len * p);
      dotEl.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`;
      dotEl.style.opacity = p > 0 && p < 1 ? '1' : '0';
      for (const s of stops) s.node.classList.toggle('is-on', at.y >= s.y - 24);
    }, 300);
    const apply = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      // The road bends, so its length is not proportional to its height. Find the point of the road
      // that is level with a line 66% down the screen, so each stop lights while it sits there.
      const targetY = window.innerHeight * 0.66 - box.top;
      let lo = 0, hi = len;
      for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (trailEl.getPointAtLength(mid).y < targetY) lo = mid; else hi = mid; }
      follow.to(reduced ? 1 : targetY <= 0 ? 0 : Math.min(1, hi / len));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(apply); };

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(el);
    window.addEventListener('scroll', schedule, { passive: true });
    return () => { ro.disconnect(); window.removeEventListener('scroll', schedule); cancelAnimationFrame(frame); follow.stop(); };
  }, [reduced]);

  return <div className="lv-road" ref={wrap}>
    <svg className="lv-road-svg" ref={svg} aria-hidden="true" preserveAspectRatio="none">
      <path ref={street} className="lv-road-street" />
      <path ref={lane} className="lv-road-lane" />
      <path ref={trail} className="lv-road-trail" />
    </svg>
    <span className="lv-road-dot" ref={dot} aria-hidden="true" />
    <ol className="lv-stops">
      {STOPS.map(({ title, line, Art }, i) => <li key={title} className={`lv-stop ${i % 2 ? 'is-flip' : ''}`}>
        <figure className="lv-stop-art" aria-hidden="true"><Art /></figure>
        <div className="lv-stop-text"><span className="lv-stop-n">{i + 1}</span><h3>{title}</h3><p>{line}</p></div>
      </li>)}
    </ol>
  </div>;
}

/* ——— Scenes. One stroke system: .ln full line, .dim faint line, .acc / .accf the amber accent
   (soft until the stop lights), text in the mono data face. viewBox 240 × 170. ——— */

function Art({ children }: { children: React.ReactNode }) {
  return <svg className="lv-art" viewBox="0 0 240 170" fill="none" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}

function ArtShop() {
  const stripes = Array.from({ length: 7 }, (_, k) => k);
  return <Art>
    <path className="dim" d="M8 152H232" />
    <rect className="ln" x="44" y="62" width="152" height="90" />
    {stripes.map((k) => k % 2 === 0 && <rect key={k} className="accf" x={44 + k * (152 / 7)} y="62" width={152 / 7} height="20" />)}
    <path className="ln" d="M36 62H204L196 82H44Z" />
    <path className="dim" d="M94 52v10M146 52v10" />
    <rect className="ln" x="76" y="30" width="88" height="22" rx="2" />
    <text className="tx is-big" x="120" y="45" textAnchor="middle">LAUNDRY</text>
    <rect className="ln" x="56" y="94" width="80" height="46" />
    <rect className="ln" x="63" y="100" width="30" height="34" rx="2" />
    <circle className="ln" cx="78" cy="119" r="10" />
    <circle className="acc lv-spin" cx="78" cy="119" r="6" strokeDasharray="4 3" />
    <rect className="ln" x="99" y="100" width="30" height="34" rx="2" />
    <circle className="ln" cx="114" cy="119" r="10" />
    <circle className="acc lv-spin" cx="114" cy="119" r="6" strokeDasharray="4 3" />
    <rect className="ln" x="148" y="94" width="36" height="58" />
    <circle className="ln" cx="176" cy="125" r="1.6" />
    <rect className="accf" x="153" y="103" width="26" height="12" rx="1.5" />
    <text className="tx is-ink" x="166" y="112" textAnchor="middle">BUKA</text>
  </Art>;
}

function ArtMap() {
  return <Art>
    <g transform="rotate(-3 120 85)">
      <rect className="paper" x="18" y="16" width="204" height="138" rx="3" />
      <path className="street" d="M18 76C80 70 150 96 222 88" />
      <path className="street" d="M98 16L86 154" />
      <path className="street is-thin" d="M18 128L222 118M164 16L176 154M18 42L98 48M120 154C130 130 150 124 222 132" />
      <circle className="ln" cx="92" cy="74" r="12" />
      <text className="tx" x="58" y="100">SIMPANG LIMA</text>
      <circle className="acc lv-catch" cx="168" cy="62" r="30" strokeDasharray="3 4" />
      <g className="lv-pin">
        <path className="accf" d="M168 64c-6-8-13-14-13-22a13 13 0 0 1 26 0c0 8-7 14-13 22z" />
        <circle className="ink" cx="168" cy="42" r="4.5" />
      </g>
      <text className="tx" x="150" y="112" transform="rotate(5 150 112)">CALON TOKO</text>
    </g>
  </Art>;
}

function Person({ x, on }: { x: number; on?: boolean }) {
  return <g className={`lv-walker ${on ? 'is-buyer' : ''}`}>
    <circle className={on ? 'acc' : 'ln'} cx={x} cy="100" r="6" />
    <path className={on ? 'acc' : 'ln'} d={`M${x - 7} 136v-18a7 7 0 0 1 14 0v18M${x - 3} 136v14M${x + 3} 136v14`} />
  </g>;
}

function ArtWalkers() {
  return <Art>
    <path className="dim" d="M8 152H232" />
    <rect className="ln" x="172" y="62" width="56" height="90" />
    <path className="accf" d="M166 62H234L228 76H172Z" />
    <rect className="ln" x="188" y="96" width="24" height="56" />
    <path className="acc" d="M40 76C92 58 146 60 182 86" strokeDasharray="4 5" />
    <path className="acc" d="M176 78l7 9-11 1" />
    <Person x={24} />
    <Person x={60} on />
    <Person x={94} />
    <Person x={126} on />
    <Person x={154} on />
    <text className="tx is-big is-acc" x="12" y="34">12–28 PEMBELI / HARI</text>
  </Art>;
}

function ArtReceipt() {
  let zig = 'M46 12H194V148';
  for (let x = 194, k = 0; x > 46; x -= 8, k++) zig += `L${x - 8} ${k % 2 ? 148 : 156}`;
  zig += 'Z';
  const rows: [string, string][] = [['MESIN CUCI', 'Rp20 jt'], ['RENOVASI', 'Rp3 jt'], ['DEPOSIT', 'Rp2 jt']];
  return <Art>
    <g transform="rotate(-4 120 85)">
      <path className="paper" d={zig} />
      <text className="tx is-big" x="120" y="32" textAnchor="middle">NOTA BIAYA AWAL</text>
      <path className="dim" d="M58 42H182" strokeDasharray="2 3" />
      {rows.map(([k, val], i) => <g key={k}><text className="tx" x="58" y={60 + i * 16}>{k}</text><text className="tx" x="182" y={60 + i * 16} textAnchor="end">{val}</text></g>)}
      <path className="dim" d="M58 104H182" strokeDasharray="2 3" />
      <text className="tx is-big is-acc" x="58" y="120">TOTAL</text>
      <text className="tx is-big is-acc" x="182" y="120" textAnchor="end">Rp25 jt</text>
      <text className="tx" x="58" y="137">+Rp4,8 jt/bulan</text>
    </g>
  </Art>;
}

function Coin({ cx, cy, acc, k }: { cx: number; cy: number; acc?: boolean; k: number }) {
  return <g className="lv-coin" style={{ '--k': k } as CSSProperties}>
    <path className={acc ? 'accf' : 'coin'} d={`M${cx - 24} ${cy}v6a24 6 0 0 0 48 0v-6`} />
    <ellipse className={acc ? 'accf' : 'coin'} cx={cx} cy={cy} rx="24" ry="6" />
    <ellipse className={acc ? 'ink-line' : 'ln'} cx={cx} cy={cy} rx="24" ry="6" />
  </g>;
}

function ArtCoins() {
  return <Art>
    <path className="dim" d="M8 152H232" />
    {Array.from({ length: 7 }, (_, k) => <Coin key={`a${k}`} cx={74} cy={140 - k * 9} k={k} />)}
    {Array.from({ length: 3 }, (_, k) => <Coin key={`b${k}`} cx={150} cy={140 - k * 9} acc k={k + 7} />)}
    <text className="tx" x="74" y="52" textAnchor="middle">TABUNGAN</text>
    <text className="tx is-big" x="74" y="66" textAnchor="middle">Rp21 jt</text>
    <text className="tx" x="150" y="88" textAnchor="middle">PINJAMAN</text>
    <text className="tx is-big is-acc" x="150" y="102" textAnchor="middle">Rp9 jt</text>
    <rect className="ln" x="180" y="22" width="56" height="42" rx="2" />
    <path className="ln" d="M180 32H236M192 18v8M224 18v8" />
    <text className="tx is-acc" x="208" y="48" textAnchor="middle">Rp1,1 jt</text>
    <text className="tx" x="208" y="58" textAnchor="middle">/BULAN</text>
  </Art>;
}

function ArtChart() {
  const mid: [number, number][] = [[30, 124], [62, 120], [94, 112], [126, 102], [158, 90], [174, 82], [190, 75], [222, 62]];
  const line = (dy: (i: number) => number) => mid.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y + dy(i)}`).join('');
  const band = line((i) => -i * 3.2) + mid.slice().reverse().map(([x, y], j) => `L${x} ${y + (mid.length - 1 - j) * 3.2}`).join('') + 'Z';
  return <Art>
    <rect className="paper" x="14" y="12" width="216" height="148" rx="3" />
    <path className="ln" d="M30 24V140H222" />
    <path className="band" d={band} />
    <path className="dim" d="M30 82H222" strokeDasharray="4 4" />
    <text className="tx" x="34" y="76">MODAL AWAL</text>
    <path className="acc lv-chart-line" d={line(() => 0)} pathLength={1} />
    <path className="ln" d="M174 82V44" />
    <path className="accf lv-flag" d="M174 44L200 51L174 58Z" />
    <text className="tx is-acc" x="168" y="36" textAnchor="end">BALIK MODAL · BLN 9</text>
    <text className="tx" x="30" y="152">BLN 1</text>
    <text className="tx" x="222" y="152" textAnchor="end">BLN 12</text>
  </Art>;
}
