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

const DOT = 23, REACH = 170;

/**
 * "Planning paper": a quiet dot grid. Painted once into a cached bitmap; dots near the pointer
 * are redrawn brighter and larger (the nearest in amber). Nothing redraws while idle.
 */
export function BlueprintField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = usePointer(canvas);
  const base = useRef<{ img: HTMLCanvasElement; key: string } | null>(null);
  const painted = useRef('');
  useCanvasLoop(canvas, (ctx, w, h) => {
    const dpr = ctx.canvas.width / Math.max(1, w);
    const p = pointer.current;
    const size = `${ctx.canvas.width}x${ctx.canvas.height}`;
    const key = `${size}|${p.active ? `${Math.round(p.x / 4)},${Math.round(p.y / 4)}` : 'off'}`;
    if (key === painted.current) return;
    painted.current = key;
    if (!base.current || base.current.key !== size) {
      const img = document.createElement('canvas');
      img.width = ctx.canvas.width; img.height = ctx.canvas.height;
      const g = img.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = 'rgba(246,248,251,.1)';
      for (let y = DOT / 2; y < h; y += DOT) for (let x = DOT / 2; x < w; x += DOT) g.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
      base.current = { img, key: size };
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(base.current.img, 0, 0);
    if (!p.active) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c0 = Math.max(0, Math.floor((p.x - REACH) / DOT)), c1 = Math.ceil((p.x + REACH) / DOT);
    const r0 = Math.max(0, Math.floor((p.y - REACH) / DOT)), r1 = Math.ceil((p.y + REACH) / DOT);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const x = DOT / 2 + c * DOT, y = DOT / 2 + r * DOT;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d >= REACH) continue;
      const near = 1 - d / REACH, size2 = 1.2 + near * 2.4;
      ctx.fillStyle = near > 0.75 ? '#E3A13B' : `rgba(215,227,240,${(0.15 + near * 0.6).toFixed(2)})`;
      ctx.fillRect(x - size2 / 2, y - size2 / 2, size2, size2);
    }
  });
  return <canvas ref={canvas} className="lv-canvas" aria-hidden="true" />;
}

type Burst = { x: number; y: number; t0: number };
const RIPPLE = { speed: 0.3, wavelength: 46, crests: 5, life: 2000, minMove: 80, max: 2 } as const;

/**
 * Isidor-style footer: vertical lines that flow to the right on layered waves and spell the
 * wordmark where they dim. Hovering sends out one burst of five ripples that then settles;
 * the pointer must move on before another burst starts. It only draws while `active`.
 */
export function WaveCanvas({ word = 'Lokavest', active }: { word?: string; active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = usePointer(canvas);
  const activeRef = useRef(active);
  activeRef.current = active;
  const mask = useRef<{ w: number; h: number; data: Uint8ClampedArray } | null>(null);
  const bursts = useRef<Burst[]>([]);
  useCanvasLoop(canvas, (ctx, w, h, t) => {
    if (t !== 0 && !activeRef.current) return; // t is 0 only for the single frame drawn under reduced motion
    const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
    if (!mask.current || mask.current.w !== W || mask.current.h !== H) {
      const off = document.createElement('canvas');
      off.width = W; off.height = H;
      const o = off.getContext('2d');
      if (o) {
        o.fillStyle = '#000';
        o.textAlign = 'center'; o.textBaseline = 'alphabetic';
        o.font = '700 100px "Geist Variable", system-ui, sans-serif';
        const size = Math.min((100 * W * 0.9) / Math.max(1, o.measureText(word).width), H * 0.62);
        o.font = `700 ${size}px "Geist Variable", system-ui, sans-serif`;
        o.fillText(word, W / 2, H * 0.97);
        mask.current = { w: W, h: H, data: o.getImageData(0, 0, W, H).data };
      }
    }
    const p = pointer.current, m = mask.current;
    const list = bursts.current;
    if (p.active && t !== 0) {
      const last = list[list.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= RIPPLE.minMove) {
        list.push({ x: p.x, y: p.y, t0: t });
        if (list.length > RIPPLE.max) list.shift();
      }
    }
    // A burst is over once its last crest has travelled out and faded.
    while (list.length && t - list[0]!.t0 > RIPPLE.life) list.shift();
    const packet = RIPPLE.wavelength * RIPPLE.crests;

    const step = 7;
    const n = Math.ceil(W / step) + 1;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#1B3769'); grad.addColorStop(0.3, '#142033'); grad.addColorStop(1, '#142033');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    const bright = new Path2D(), dim = new Path2D();
    for (let i = 0; i < n; i++) {
      const x0 = i * step + 3;
      // Neighbouring lines share almost the same phase, so they flow together and never cross;
      // the randomness comes from several incommensurate waves and a slowly varying amplitude.
      const am = 1 + 0.3 * Math.sin(x0 * 0.0037 + 1.3) + 0.15 * Math.sin(x0 * 0.0113);
      let prevDim: boolean | null = null;
      for (let y = 0; y <= H; y += 6) {
        const env = 0.3 + 0.7 * Math.min(1, y / (H * 0.5));
        let x = x0
          + 24 * am * env * Math.sin(0.011 * x0 - t * 0.00042 + y * 0.0034)
          + 13 * am * env * Math.sin(0.027 * x0 - t * 0.00078 + y * 0.012 + 1.7)
          + 6 * env * Math.sin(0.047 * x0 - t * 0.0012 + y * 0.021 + 4.1)
          + 7 * env * Math.sin(y * 0.006 + t * 0.0003);
        for (const b of list) {
          const age = t - b.t0;
          const u = age * RIPPLE.speed - Math.hypot(x0 - b.x, y - b.y);
          if (u <= 0 || u >= packet) continue; // outside the five crests
          const fade = 1 - age / RIPPLE.life;
          x += 12 * fade * Math.sin(Math.PI * u / packet) * Math.sin((2 * Math.PI * u) / RIPPLE.wavelength);
        }
        let isDim = false;
        if (m) {
          // The glyph is read at the line's resting column, so the letters stay legible while the line sways.
          const mx = Math.min(m.w - 1, Math.max(0, Math.round(x0))), my = Math.min(m.h - 1, Math.max(0, y));
          isDim = (m.data[(my * m.w + mx) * 4 + 3] ?? 0) > 120;
        }
        const path = isDim ? dim : bright;
        if (prevDim === isDim) path.lineTo(x, y);
        else { path.moveTo(x, y); prevDim = isDim; }
      }
    }
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = 'rgba(215,227,240,.72)';
    ctx.stroke(bright);
    ctx.strokeStyle = 'rgba(215,227,240,.06)';
    ctx.stroke(dim);
  });
  return <canvas ref={canvas} className="lv-canvas" aria-hidden="true" />;
}
