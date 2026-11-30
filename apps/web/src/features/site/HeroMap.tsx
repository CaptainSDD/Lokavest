import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject } from 'react';
import { useCanvasLoop } from './motion';
import { Icon, type IconName } from './icons';
import { drawBuildings, prepareBuildings } from './hero-buildings';

/** Written by the hero on scroll, read by the canvas every frame. No React state involved. */
export type MapState = { intro: number; dive: number; bfs: number; pins: number; reveal: number };
export type MapPin = { id: IconName; label: string; name: string; x: number; y: number; d: number };
/**
 * Built by apps/web/scripts/build-hero-map.mjs from the OSM snapshot. `seg`: roads the search
 * reaches, 7 ints each (x0, y0, x1, y1, d0, d1, cls), nearest first. `far`: every other road as
 * polylines (cls, n, then n x/y pairs). Metres from Simpang Lima, x east, y south.
 */
export type HeroMapData = { attribution: string; snapshot: string; center: [number, number]; radius: number; seg: number[]; far: number[]; pins: MapPin[] };

/**
 * Neon pin colours, one per business type. A documented exception to the 9-colour palette
 * (DESIGN.md): used only on the dark hero map, never for text on light surfaces.
 */
export const PIN_COLORS: Record<string, string> = {
  food: '#FF4D6D', beverages: '#FF8A3D', stationery: '#FACC15', minimarket: '#34D399',
  laundry: '#22D3EE', pharmacy: '#A78BFA', salon: '#F472B6',
};

const STRIDE = 7;
const BUCKETS = 64;
const GLOW_RADIUS = 320; // metres of road around a pin that light up in its colour
/** Pixels kept clear around the pins so their labels stay on screen. */
const MARGIN_X = 150, MARGIN_Y = 100;
const START_VIEW = 620; // metres from the centre to the nearest screen edge before the search
const IDLE_INTERVAL = 5000;
const IDLE_DURATION = 1150;
const IDLE_REACH = 380; // metres along the roads
const IDLE_TRAIL = 110;

type Frame = { cx: number; cy: number; hx: number; hy: number };
type Prepared = {
  seg: Int16Array; n: number;
  base: Path2D[]; buckets: Path2D[]; bucketOf: Uint8Array; glow: Path2D[];
  maxD: number; step: number; frame: Frame;
};

/** The box around every pin: the camera ends centred on it, not on the square. */
export function pinFrame(pins: MapPin[]): Frame {
  const xs = pins.map((p) => p.x), ys = pins.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, hx: Math.max(1, (x1 - x0) / 2), hy: Math.max(1, (y1 - y0) / 2) };
}

function prepare(data: HeroMapData): Prepared {
  const seg = Int16Array.from(data.seg);
  const n = seg.length / STRIDE;
  const maxD = Math.max(...data.pins.map((p) => p.d)) + 120;
  const step = maxD / BUCKETS;
  const base = [new Path2D(), new Path2D(), new Path2D()];
  const buckets = Array.from({ length: BUCKETS }, () => new Path2D());
  const glow = data.pins.map(() => new Path2D());
  const bucketOf = new Uint8Array(n).fill(255);
  for (let i = 0; i < n; i++) {
    const o = i * STRIDE;
    const x0 = seg[o]!, y0 = seg[o + 1]!, x1 = seg[o + 2]!, y1 = seg[o + 3]!, d1 = seg[o + 5]!;
    const road = base[seg[o + 6]!]!;
    road.moveTo(x0, y0); road.lineTo(x1, y1);
    if (d1 < maxD) {
      const b = Math.min(BUCKETS - 1, Math.floor(d1 / step));
      buckets[b]!.moveTo(x0, y0); buckets[b]!.lineTo(x1, y1);
      bucketOf[i] = b;
    }
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    data.pins.forEach((p, k) => {
      if (Math.hypot(mx - p.x, my - p.y) < GLOW_RADIUS) { glow[k]!.moveTo(x0, y0); glow[k]!.lineTo(x1, y1); }
    });
  }
  const far = data.far ?? [];
  for (let i = 0; i < far.length;) {
    const road = base[far[i]!]!, count = far[i + 1]!;
    i += 2;
    for (let k = 0; k < count; k++, i += 2) (k === 0 ? road.moveTo(far[i]!, far[i + 1]!) : road.lineTo(far[i]!, far[i + 1]!));
  }
  return { seg, n, base, buckets, bucketOf, glow, maxD, step, frame: pinFrame(data.pins) };
}

/** Pixels per metre when every pin fits on screen with room for its label. */
export function fitScale(w: number, h: number, halfX: number, halfY: number): number {
  // Narrow screens show icon-only pins, so they need far less room.
  const mx = Math.min(MARGIN_X, w * 0.08), my = Math.min(MARGIN_Y, h * 0.1);
  return Math.max(0.02, Math.min((w / 2 - mx) / halfX, (h / 2 - my) / halfY));
}

const smooth = (v: number) => v * v * (3 - 2 * v);

/** Draw a short moving band on the main roads east and west of the square. */
function drawIdleGlint(ctx: CanvasRenderingContext2D, map: Prepared, scale: number, progress: number) {
  const head = 75 + (IDLE_REACH + IDLE_TRAIL - 75) * progress;
  const tail = head - IDLE_TRAIL;
  const limit = Math.min(head, IDLE_REACH);
  const seg = map.seg;
  const path = new Path2D();
  for (let i = 0; i < seg.length; i += STRIDE) {
    const d0 = seg[i + 4]!, d1 = seg[i + 5]!;
    if (d0 >= limit) break;
    if (seg[i + 6] !== 0 || d1 <= tail) continue;
    const x0 = seg[i]!, y0 = seg[i + 1]!, x1 = seg[i + 2]!, y1 = seg[i + 3]!;
    if (Math.abs(x0 + x1) < .65 * Math.abs(y0 + y1)) continue;
    const span = Math.max(1, d1 - d0);
    const from = Math.max(0, (tail - d0) / span);
    const to = Math.min(1, (limit - d0) / span);
    path.moveTo(x0 + (x1 - x0) * from, y0 + (y1 - y0) * from);
    path.lineTo(x0 + (x1 - x0) * to, y0 + (y1 - y0) * to);
  }
  ctx.strokeStyle = '#E3A13B';
  ctx.globalAlpha = .62 * Math.sin(Math.PI * progress);
  ctx.lineWidth = 1.8 / scale;
  ctx.stroke(path);
  ctx.globalAlpha = 1;
}

/**
 * Simpang Lima on a dark map. Scrolling widens the panel, then a search spreads from the
 * square along the real road network (each road lights up once its road distance from the
 * square is reached), stops, and the places it found appear as glowing pins.
 */
export function HeroMap({ state }: { state: MutableRefObject<MapState> }) {
  const [data, setData] = useState<HeroMapData | null>(null);
  useEffect(() => {
    let live = true;
    import('./hero-map.json').then((m) => { if (live) setData(m.default as HeroMapData); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  const frame = data ? pinFrame(data.pins) : null;
  return <>
    {data && <MapCanvas data={data} state={state} />}
    <span className="lv-map-origin" aria-hidden="true">
      <i className="lv-map-core" />
      <span className="lv-map-origin-label"><b>Simpang Lima</b><small>Semarang</small></span>
    </span>
    {data && frame && <ul className="lv-map-pins" aria-label="Contoh usaha yang ditemukan di sekitar Simpang Lima">
      {data.pins.map((p, i) => <li key={p.id} className="lv-map-pin" style={{ '--x': p.x - frame.cx, '--y': p.y - frame.cy, '--i': i, '--c': PIN_COLORS[p.id] ?? '#E3A13B' } as CSSProperties}>
        <span className="lv-map-chip"><Icon name={p.id} size={16} /><span><b>{p.label}</b><small>{p.name}</small></span></span>
        <span className="lv-map-dot" aria-hidden="true" />
      </li>)}
    </ul>}
    <span className="lv-map-credit">© OpenStreetMap</span>
  </>;
}

function MapCanvas({ data, state }: { data: HeroMapData; state: MutableRefObject<MapState> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const prep = useRef<Prepared | null>(null);
  const buildings = useRef<ReturnType<typeof prepareBuildings> | null>(null);
  const painted = useRef('');
  const idle = useRef({ startedAt: 0, cancelled: false });
  useEffect(() => {
    const cancel = () => { idle.current.cancelled = true; };
    const onVisibility = () => { idle.current.startedAt = 0; };
    window.addEventListener('scroll', cancel, { passive: true, once: true });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('scroll', cancel);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
  useCanvasLoop(canvas, (ctx, w, h, t) => {
    const st = state.current;
    if (!prep.current) prep.current = prepare(data);
    const P = prep.current;
    const panel = canvas.current?.parentElement;
    if (st.reveal >= 0.995) return; // covered by the light circle
    const F = P.frame;
    const end = fitScale(w, h, F.hx, F.hy);
    let glint = 0;
    if (t > 0 && st.dive === 0 && st.bfs === 0 && !idle.current.cancelled && !document.hidden) {
      if (!idle.current.startedAt) idle.current.startedAt = t;
      const elapsed = t - idle.current.startedAt;
      const phase = elapsed % IDLE_INTERVAL;
      if (elapsed >= IDLE_INTERVAL && phase < IDLE_DURATION) glint = Math.floor(phase / IDLE_DURATION * 48) / 48;
    }
    const key = `${ctx.canvas.width}x${ctx.canvas.height}|${st.intro.toFixed(3)}|${st.dive.toFixed(3)}|${st.bfs.toFixed(4)}|${st.pins.toFixed(3)}|${glint}`;
    if (key === painted.current) return;
    painted.current = key;

    // Camera: the square sits where the panel's centre is (75% → 50% as the panel widens),
    // grows slightly while the panel opens, then the view eases out and over to frame every pin.
    const eased = 1 - Math.pow(1 - st.dive, 2);
    const ax = w * (0.75 - 0.25 * eased), ay = h / 2;
    const start = (Math.min(w, h) / 2 / START_VIEW) * (0.82 + 0.18 * eased);
    const z = smooth(Math.min(1, st.bfs * 1.15));
    const close = 1 - smooth(st.intro);
    const tilt = close * .86;
    const scene = 1 - smooth(Math.min(1, Math.max(0, (st.intro - .25) / .75)));
    const s = (start + (end - start) * z) * (1 + 1.15 * close);
    const groundY = s * Math.cos(tilt);
    const camX = F.cx * z, camY = F.cy * z;
    const ox = ax - camX * s, oy = ay - camY * s; // the square on screen

    if (panel) {
      panel.style.setProperty('--map-s', end.toFixed(5));
      // Where the square ends up, so the light circle opens from it.
      const stage = panel.parentElement;
      stage?.style.setProperty('--ox', `${(w / 2 - F.cx * end).toFixed(1)}px`);
      stage?.style.setProperty('--oy', `${(h / 2 - F.cy * end).toFixed(1)}px`);
      const origin = panel.querySelector<HTMLElement>('.lv-map-origin');
      if (origin) {
        // Sits exactly on the square: the glowing core is centred on it, the name beside it.
        origin.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0)`;
        origin.style.opacity = String(Math.max(0, 1 - st.bfs * 4));
      }
    }

    const dpr = ctx.canvas.width / Math.max(1, w);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#142033';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    if (scene > 0) {
      ctx.globalAlpha = scene;
      ctx.fillStyle = '#263B53';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.globalAlpha = 1;
    }
    ctx.setTransform(dpr * s, 0, 0, dpr * groundY, dpr * ox, dpr * oy);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    if (scene > 0) {
      buildings.current ??= prepareBuildings();
      ctx.globalAlpha = scene;
      ctx.fillStyle = '#28534F';
      ctx.fill(buildings.current.square);
      ctx.globalAlpha = 1;
    }

    const widths = [2.6, 1.6, 0.9], alphas = [0.34, 0.24, 0.14];
    for (let c = 2; c >= 0; c--) {
      ctx.lineWidth = widths[c]! / s + scene * (c === 0 ? 3 : 1.2);
      ctx.strokeStyle = `rgba(215,227,240,${alphas[c]! + (c === 0 ? .22 : .12) * scene})`;
      ctx.stroke(P.base[c]!);
    }

    if (scene > 0 && buildings.current) {
      drawBuildings(ctx, buildings.current.buildings, tilt, scene, {
        left: -ox / s, right: (w - ox) / s, top: -oy / groundY, bottom: (h - oy) / groundY,
      });
    }
    if (glint > 0) drawIdleGlint(ctx, P, s, glint);

    const D = st.bfs * P.maxD;
    if (D > 0) {
      ctx.strokeStyle = '#E3A13B';
      // The search steps back once the pins arrive, so their colours carry the picture.
      ctx.globalAlpha = 0.9 - 0.5 * st.pins;
      ctx.lineWidth = 1.7 / s;
      const full = Math.floor(D / P.step);
      for (let b = 0; b < full && b < BUCKETS; b++) ctx.stroke(P.buckets[b]!);
      const edge = new Path2D(), front = new Path2D();
      const r = 2.6 / s;
      const seg = P.seg;
      for (let i = 0; i < P.n; i++) {
        const o = i * STRIDE;
        const d0 = seg[o + 4]!;
        if (d0 >= D) break; // sorted by d0
        const b = P.bucketOf[i]!;
        if (b !== 255 && b < full) continue; // already drawn with its bucket
        const d1 = seg[o + 5]!;
        const x0 = seg[o]!, y0 = seg[o + 1]!, x1 = seg[o + 2]!, y1 = seg[o + 3]!;
        edge.moveTo(x0, y0);
        if (d1 <= D) { edge.lineTo(x1, y1); continue; }
        const t = (D - d0) / Math.max(1, d1 - d0);
        const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        edge.lineTo(x, y);
        if (st.bfs < 1) { front.moveTo(x + r, y); front.arc(x, y, r, 0, Math.PI * 2); }
      }
      ctx.stroke(edge);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#E3A13B';
      ctx.fill(front);
      if (st.bfs < 1) {
        // A faint ring shows the search spreading out from the square.
        ctx.strokeStyle = 'rgba(227,161,59,.28)';
        ctx.lineWidth = 1 / s;
        ctx.setLineDash([5 / s, 7 / s]);
        ctx.beginPath(); ctx.arc(0, 0, D * 0.8, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Each pin lights the streets around it in its own colour, with a soft halo.
    if (st.pins > 0) {
      data.pins.forEach((p, k) => {
        const on = Math.min(1, Math.max(0, st.pins * data.pins.length - k));
        if (on <= 0) return;
        const color = PIN_COLORS[p.id] ?? '#E3A13B';
        const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, GLOW_RADIUS * 1.2);
        halo.addColorStop(0, `${color}55`); halo.addColorStop(1, `${color}00`);
        ctx.globalAlpha = on;
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(p.x, p.y, GLOW_RADIUS * 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2 / s;
        ctx.shadowColor = color; ctx.shadowBlur = 10 * dpr;
        ctx.stroke(P.glow[k]!);
        ctx.shadowBlur = 0;
      });
      ctx.globalAlpha = 1;
    }

    // The marker remains round and in the same place as the camera levels out.
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
    ctx.fillStyle = '#E3A13B';
    ctx.beginPath(); ctx.arc(0, 0, 6 / s, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(227,161,59,.5)';
    ctx.lineWidth = 1.5 / s;
    ctx.beginPath(); ctx.arc(0, 0, 13 / s, 0, Math.PI * 2); ctx.stroke();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  });
  return <canvas ref={canvas} className="lv-canvas" aria-hidden="true" />;
}
