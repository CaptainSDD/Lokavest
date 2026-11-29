import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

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
export function Shuffle({ text }: { text: string }) {
  const [shown, shuffle] = useShuffle(text);
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const target = host.current?.closest('a,button');
    if (!target) return;
    target.addEventListener('mouseenter', shuffle);
    target.addEventListener('focus', shuffle);
    return () => { target.removeEventListener('mouseenter', shuffle); target.removeEventListener('focus', shuffle); };
  }, [shuffle]);
  return <span ref={host} className="lv-shuffle"><span className="sr-only">{text}</span><span aria-hidden="true">{shown}</span></span>;
}

/** True once the element has been seen; stays true. */
export function useInView<T extends Element>(ref: RefObject<T | null>, rootMargin = '0px 0px -30% 0px'): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || seen) return;
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) { setSeen(true); observer.disconnect(); } }, { rootMargin });
    observer.observe(node);
    // Elements near the bottom of the page may never climb past the trigger line; the end of the page counts as arrived.
    const atEnd = () => {
      const box = node.getBoundingClientRect();
      if (box.top < window.innerHeight && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) setSeen(true);
    };
    window.addEventListener('scroll', atEnd, { passive: true });
    return () => { observer.disconnect(); window.removeEventListener('scroll', atEnd); };
  }, [ref, rootMargin, seen]);
  return seen;
}

/** Counts from 0 to `to` once visible, and again each time the pointer enters it. */
export function CountUp({ to, format, duration = 1200 }: { to: number; format: (n: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref);
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(0);
  const [replay, setReplay] = useState(0);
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
  }, [seen, reduced, to, duration, replay]);
  return <span ref={ref} className="lv-count" onMouseEnter={() => setReplay((n) => n + 1)}><span className="sr-only">{format(to)}</span><span aria-hidden="true">{format(value)}</span></span>;
}

/** Adds `is-in` once the element scrolls into view, for CSS reveal transitions. */
export function Reveal({ as: Tag = 'div', className = '', children, delay = 0 }: { as?: 'div' | 'section' | 'li' | 'article'; className?: string; children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref);
  return <Tag ref={ref as never} className={`lv-reveal ${seen ? 'is-in' : ''} ${className}`} style={{ transitionDelay: `${160 + delay}ms` }}>{children}</Tag>;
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

/**
 * Scroll-linked values trail the scrollbar instead of snapping to it: each frame the shown
 * value closes part of the gap to the target (exponential ease, frame-rate independent), so
 * a fast flick plays out over ~half a second rather than in one jump. `lag` is the time
 * constant in ms; about 3 × lag to settle.
 */
export function smoothFollow(write: (value: number) => void, lag = 220) {
  let target = 0, shown = Number.NaN, frame = 0, last = 0;
  const step = (now: number) => {
    frame = 0;
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    shown += (target - shown) * (1 - Math.exp(-dt / lag));
    if (Math.abs(target - shown) < 0.0004) shown = target;
    write(shown);
    if (shown !== target) frame = requestAnimationFrame(step); else last = 0;
  };
  return {
    to(value: number) {
      target = value;
      if (Number.isNaN(shown)) { shown = value; write(value); return; }
      if (!frame) { last = 0; frame = requestAnimationFrame(step); }
    },
    stop() { cancelAnimationFrame(frame); frame = 0; },
  };
}
