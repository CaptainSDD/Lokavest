import { useEffect, useRef, type MutableRefObject } from 'react';
import { useCanvasLoop } from './motion';

type Pointer = { x: number; y: number; active: boolean };

function usePointer(canvas: React.RefObject<HTMLCanvasElement | null>): MutableRefObject<Pointer> {
  const pointer = useRef<Pointer>({ x: 0, y: 0, active: false });
  useEffect(() => {
    const node = canvas.current?.parentElement;
    if (!node) return;
    const move = (e: PointerEvent) => { const box = canvas.current!.getBoundingClientRect(); pointer.current = { x: e.clientX - box.left, y: e.clientY - box.top, active: true }; };
    const leave = () => { pointer.current = { ...pointer.current, active: false }; };
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerleave', leave);
    return () => { node.removeEventListener('pointermove', move); node.removeEventListener('pointerleave', leave); };
  }, [canvas]);
  return pointer;
}

const SPIRAL_TEXT = 'LOKASI · PELANGGAN · MODAL · BALIK MODAL · LOKAVEST · ';
const MONO = '"Geist Mono Variable", ui-monospace, monospace';

/** Written by the hero on scroll, read by the canvas every frame. No React state involved. */
export type SpiralState = { dive: number; reveal: number };

type Ring = { r: number; size: number; dir: 1 | -1; speed: number; fade: number; n: number; cos: Float32Array; sin: Float32Array; glyph: Uint8Array };
type Atlas = { img: HTMLCanvasElement; cw: number; ch: number; index: Map<string, number> };

const ATLAS_FONT = 64;

/** Every glyph drawn once; the ring loop then only blits, which is far cheaper than fillText. */
function buildAtlas(): Atlas {
  const chars = [...new Set(SPIRAL_TEXT)].filter((c) => c !== ' ');
  const cw = 44, ch = 84;
  const img = document.createElement('canvas');
  img.width = cw * chars.length; img.height = ch;
  const g = img.getContext('2d')!;
  g.font = `450 ${ATLAS_FONT}px ${MONO}`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#F6F8FB';
  const index = new Map<string, number>();
  chars.forEach((c, i) => { index.set(c, i); g.fillText(c, cw * i + cw / 2, ch / 2); });
  return { img, cw, ch, index };
}

function buildRings(atlas: Atlas): Ring[] {
  const rings: Ring[] = [];
  for (let k = 0; k < 46; k++) {
    const r = 44 + k * 44;
    const size = 9 + k * 0.9;
    const n = Math.max(8, Math.floor((2 * Math.PI * r) / (size * 0.72)));
    const cos = new Float32Array(n), sin = new Float32Array(n), glyph = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      cos[i] = Math.cos(a); sin[i] = Math.sin(a);
      const gap = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
      const ch = SPIRAL_TEXT[(i + k * 5) % SPIRAL_TEXT.length]!;
      // 255 marks a gap or a space: broken-print look without per-frame randomness.
      glyph[i] = gap - Math.floor(gap) < 0.3 || ch === ' ' ? 255 : atlas.index.get(ch) ?? 255;
    }
    rings.push({ r, size, dir: k % 2 === 0 ? 1 : -1, speed: 0.00004 * (1 + 30 / (k + 3)), fade: Math.min(1, 0.35 + k * 0.05), n, cos, sin, glyph });
  }
  return rings;
}

/**
 * Rings of text turning in alternate directions around a light core, drawn on one
 * full-width canvas. The hero narrows it with clip-path, so it is never resized
 * while scrolling. Each frame only visible glyphs are blitted from a pre-rendered atlas.
 */
export function SpiralCanvas({ state }: { state: MutableRefObject<SpiralState> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cache = useRef<{ atlas: Atlas; rings: Ring[] } | null>(null);
  useCanvasLoop(canvas, (ctx, w, h, t) => {
    const st = state.current;
    if (st.reveal >= 0.995) return; // fully covered by the light circle
    if (!cache.current) { const atlas = buildAtlas(); cache.current = { atlas, rings: buildRings(atlas) }; }
    const { atlas, rings } = cache.current;
    const dpr = ctx.canvas.width / Math.max(1, w);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const dive = st.dive;
    const eased = 1 - Math.pow(1 - dive, 2);
    const scale = 1 + eased * 2;
    const cx = w * (0.75 - 0.25 * eased), cy = h / 2;
    // Distance range from the centre to the viewport, so rings that miss it are skipped whole.
    const dx = Math.max(0, -cx, cx - w), dy = Math.max(0, -cy, cy - h);
    const minD = Math.hypot(dx, dy);
    const maxD = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
    const fadeAll = 1 - eased * 0.45;
    for (let k = 0; k < rings.length; k++) {
      const ring = rings[k]!;
      const R = ring.r * scale, size = ring.size * scale;
      if (R + size < minD) continue;
      if (R - size > maxD) break;
      const spin = ring.dir * t * ring.speed;
      const rc = Math.cos(spin), rs = Math.sin(spin);
      const s = (size / ATLAS_FONT) * dpr;
      ctx.globalAlpha = ring.fade * fadeAll;
      for (let i = 0; i < ring.n; i++) {
        const g = ring.glyph[i]!;
        if (g === 255) continue;
        const bc = ring.cos[i]!, bs = ring.sin[i]!;
        const cosA = bc * rc - bs * rs, sinA = bs * rc + bc * rs;
        const x = cx + R * cosA, y = cy + R * sinA;
        if (x < -size || x > w + size || y < -size || y > h + size) continue;
        // Rotation of a glyph standing on the ring: angle a + 90deg.
        ctx.setTransform(-sinA * s, cosA * s, -cosA * s, -sinA * s, x * dpr, y * dpr);
        ctx.drawImage(atlas.img, g * atlas.cw, 0, atlas.cw, atlas.ch, -atlas.cw / 2, -atlas.ch / 2, atlas.cw, atlas.ch);
      }
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.fillStyle = '#D7E3F0';
    ctx.arc(cx, cy, 26 * scale, 0, Math.PI * 2);
    ctx.fill();
  });
  return <canvas ref={canvas} className="lv-canvas" aria-hidden="true" />;
}

const FIELD_WORDS = ['LOKASI', 'PELANGGAN', 'PESAING', 'MODAL', 'SEWA', 'HPP', 'KAS', 'P50', 'BALIK MODAL', 'TITIK IMPAS', 'PINJAMAN', 'SEMARANG', 'RISIKO', 'OMZET'];
const FIELD_CW = 9.5, FIELD_RH = 16, FIELD_REACH = 130;

/**
 * A field of small mono words. The whole field is painted once into a cached bitmap;
 * each frame only the few hundred characters near the pointer are redrawn, brighter
 * and reshuffled. When the pointer is away nothing is redrawn at all.
 */
export function PixelField({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = usePointer(canvas);
  const stream = useRef<string>('');
  const base = useRef<{ img: HTMLCanvasElement; key: string } | null>(null);
  const painted = useRef('');
  if (!stream.current) {
    let s = '';
    for (let i = 0; i < 600; i++) s += FIELD_WORDS[(i * 7 + (i >> 2)) % FIELD_WORDS.length] + ' · ';
    stream.current = s;
  }
  const ink = tone === 'dark' ? '246,248,251' : '20,32,51';
  // Eight alpha steps, built once, so the hot loop never formats a colour string.
  const inks = Array.from({ length: 8 }, (_, i) => `rgba(${ink},${(0.18 + (i / 7) * 0.77).toFixed(2)})`);
  useCanvasLoop(canvas, (ctx, w, h) => {
    const text = stream.current;
    const dpr = ctx.canvas.width / Math.max(1, w);
    const p = pointer.current;
    const key = `${ctx.canvas.width}x${ctx.canvas.height}|${p.active ? `${Math.round(p.x / 6)},${Math.round(p.y / 6)}` : 'off'}`;
    if (key === painted.current) return;
    painted.current = key;
    if (!base.current || base.current.key !== `${ctx.canvas.width}x${ctx.canvas.height}`) {
      const img = document.createElement('canvas');
      img.width = ctx.canvas.width; img.height = ctx.canvas.height;
      const g = img.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.font = `450 11px ${MONO}`; g.textBaseline = 'top';
      g.fillStyle = `rgba(${ink},.1)`;
      const cols = Math.ceil(w / FIELD_CW), rows = Math.ceil(h / FIELD_RH);
      for (let r = 0; r < rows; r++) {
        const offset = (r * 37) % text.length;
        for (let c = 0; c < cols; c++) { const ch = text[(offset + c) % text.length]!; if (ch !== ' ') g.fillText(ch, c * FIELD_CW, r * FIELD_RH); }
      }
      base.current = { img, key: `${ctx.canvas.width}x${ctx.canvas.height}` };
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(base.current.img, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!p.active) return;
    ctx.font = `450 11px ${MONO}`; ctx.textBaseline = 'top';
    const c0 = Math.max(0, Math.floor((p.x - FIELD_REACH) / FIELD_CW)), c1 = Math.ceil((p.x + FIELD_REACH) / FIELD_CW);
    const r0 = Math.max(0, Math.floor((p.y - FIELD_REACH) / FIELD_RH)), r1 = Math.ceil((p.y + FIELD_REACH) / FIELD_RH);
    for (let r = r0; r <= r1; r++) {
      const offset = (r * 37) % text.length;
      for (let c = c0; c <= c1; c++) {
        const x = c * FIELD_CW, y = r * FIELD_RH;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d >= FIELD_REACH) continue;
        let ch = text[(offset + c) % text.length]!;
        if (ch === ' ') continue;
        const near = 1 - d / FIELD_REACH;
        if (near > 0.55 && Math.random() < 0.25) ch = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[Math.floor(Math.random() * 36)]!;
        ctx.clearRect(x, y, FIELD_CW, FIELD_RH);
        ctx.fillStyle = inks[Math.min(inks.length - 1, Math.floor(near * inks.length))]!;
        ctx.fillText(ch, x, y);
      }
    }
    // Force a repaint next frame while the pointer stays active, so letters keep shuffling.
    painted.current = '';
  });
  return <canvas ref={canvas} className="lv-canvas" aria-hidden="true" />;
}

/**
 * Isidor-style footer: thin vertical lines that sway, bend away from the pointer,
 * and spell the wordmark where they kink.
 */
export function WaveCanvas({ word = 'Lokavest' }: { word?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = usePointer(canvas);
  const mask = useRef<{ w: number; h: number; data: Uint8ClampedArray } | null>(null);
  useCanvasLoop(canvas, (ctx, w, h, t) => {
    if (!mask.current || mask.current.w !== Math.round(w) || mask.current.h !== Math.round(h)) {
      const off = document.createElement('canvas');
      off.width = Math.max(1, Math.round(w)); off.height = Math.max(1, Math.round(h));
      const o = off.getContext('2d');
      if (o) {
        o.fillStyle = '#142033';
        const size = Math.min(w / (word.length * 0.56), h * 0.6);
        o.font = `600 ${size}px "Geist Variable", system-ui, sans-serif`;
        o.textAlign = 'center'; o.textBaseline = 'alphabetic';
        o.fillText(word, w / 2, h * 0.92);
        mask.current = { w: off.width, h: off.height, data: o.getImageData(0, 0, off.width, off.height).data };
      }
    }
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1B3769'); grad.addColorStop(0.35, '#142033'); grad.addColorStop(1, '#142033');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const p = pointer.current;
    const m = mask.current;
    ctx.lineWidth = 1;
    for (let x0 = 4; x0 < w; x0 += 9) {
      ctx.beginPath();
      for (let y = 0; y <= h; y += 6) {
        let x = x0 + Math.sin(y * 0.011 + t * 0.0007 + x0 * 0.013) * (6 + (y / h) * 10);
        if (p.active) {
          const d = Math.hypot(p.x - x0, p.y - y);
          if (d < 180) x += ((x0 - p.x) / (d + 1)) * (180 - d) * 0.35;
        }
        if (m) {
          const mx = Math.min(m.w - 1, Math.max(0, Math.round(x0))), my = Math.min(m.h - 1, Math.max(0, Math.round(y)));
          if ((m.data[(my * m.w + mx) * 4 + 3] ?? 0) > 120) x += 7;
        }
        if (y === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(215,227,240,.55)';
      ctx.stroke();
    }
  });
  return <canvas ref={canvas} className="lv-canvas" aria-hidden="true" />;
}
