import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%+=/<>';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

/** Scrambles `text` for ~400ms, then settles left to right (Isidor-style hover). */
export function useShuffle(text: string): [string, () => void] {
  const [shown, setShown] = useState(text);
  const frame = useRef<number | null>(null);
  const reduced = usePrefersReducedMotion();
  useEffect(() => { setShown(text); }, [text]);
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);
  const run = useCallback(() => {
    if (reduced) { setShown(text); return; }
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 420);
      const settled = Math.floor(progress * text.length);
      setShown([...text].map((ch, i) => (ch === ' ' || i < settled ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]!)).join(''));
      frame.current = progress < 1 ? requestAnimationFrame(tick) : null;
    };
    frame.current = requestAnimationFrame(tick);
  }, [text, reduced]);
  return [shown, run];
}

/** Text that shuffles on hover/focus of the nearest interactive parent. Screen readers get the plain text. */
export function Shuffle({ text, run }: { text: string; run?: number }) {
  const [shown, shuffle] = useShuffle(text);
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const target = host.current?.closest('a,button');
    if (!target) return;
    target.addEventListener('mouseenter', shuffle);
    target.addEventListener('focus', shuffle);
    return () => { target.removeEventListener('mouseenter', shuffle); target.removeEventListener('focus', shuffle); };
  }, [shuffle]);
  // An external counter re-triggers the scramble, e.g. when the label itself changes.
  useEffect(() => { if (run !== undefined && run > 0) shuffle(); }, [run, shuffle]);
  return <span ref={host} className="lv-shuffle"><span className="sr-only">{text}</span><span aria-hidden="true">{shown}</span></span>;
}

/**
 * Letters roll like an odometer when the parent `.lv-odo-host` is hovered or focused
 * (contentarchitecture-style). Pure CSS; each column holds 5 random glyphs then the real one.
 */
export function Odometer({ text }: { text: string }) {
  return <span className="lv-odo"><span className="sr-only">{text}</span><span aria-hidden="true" className="lv-odo-row">
    {[...text].map((ch, i) => ch === ' '
      ? <span key={i} className="lv-odo-space"> </span>
      : <span key={i} className="lv-odo-col" style={{ '--i': i } as CSSProperties}>
          <span className="lv-odo-ghost">{ch}</span>
          <span className="lv-odo-reel">{[ch, ...pseudoGlyphs(ch, i), ch].map((g, k) => <span key={k}>{g}</span>)}</span>
        </span>)}
  </span></span>;
}

function pseudoGlyphs(ch: string, i: number): string[] {
  // Deterministic, so server and client render the same reel.
  const seed = ch.charCodeAt(0) * 31 + i * 17;
  return [0, 1, 2, 3].map((k) => GLYPHS[(seed + k * 7) % GLYPHS.length]!);
}

/** True once the element has been seen; stays true. */
export function useInView<T extends Element>(ref: RefObject<T | null>, rootMargin = '0px 0px -15% 0px'): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || seen) return;
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) { setSeen(true); observer.disconnect(); } }, { rootMargin });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, rootMargin, seen]);
  return seen;
}

/** Counts from 0 to `to` once visible. */
export function CountUp({ to, format, duration = 1200 }: { to: number; format: (n: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref);
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!seen) return;
    if (reduced) { setValue(to); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(to * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seen, reduced, to, duration]);
  return <span ref={ref} className="lv-count"><span className="sr-only">{format(to)}</span><span aria-hidden="true">{format(value)}</span></span>;
}

/** Adds `is-in` once the element scrolls into view, for CSS reveal transitions. */
export function Reveal({ as: Tag = 'div', className = '', children, delay = 0 }: { as?: 'div' | 'section' | 'li' | 'article'; className?: string; children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref);
  return <Tag ref={ref as never} className={`lv-reveal ${seen ? 'is-in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</Tag>;
}

/** Runs `draw` every frame only while the canvas is on screen and motion is allowed. */
export function useCanvasLoop(canvas: RefObject<HTMLCanvasElement | null>, draw: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void) {
  const reduced = usePrefersReducedMotion();
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext('2d');
    if (!node || !ctx) return;
    let frame = 0;
    let visible = true;
    let width = 0, height = 0;
    const resize = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const box = node.getBoundingClientRect();
      width = box.width; height = box.height;
      const cw = Math.max(1, Math.round(width * dpr)), ch = Math.max(1, Math.round(height * dpr));
      // Setting width/height clears the bitmap even when unchanged, which would erase canvases
      // that skip redrawing while nothing moves. Only touch them on a real size change.
      if (node.width !== cw || node.height !== ch) { node.width = cw; node.height = ch; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) drawRef.current(ctx, width, height, 0);
    };
    const loop = (t: number) => { if (visible) drawRef.current(ctx, width, height, t); frame = requestAnimationFrame(loop); };
    resize();
    const resizer = new ResizeObserver(resize);
    resizer.observe(node);
    const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([e]) => { visible = e?.isIntersecting ?? true; });
    io?.observe(node);
    if (reduced) drawRef.current(ctx, width, height, 0);
    else frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); resizer.disconnect(); io?.disconnect(); };
  }, [canvas, reduced]);
}
