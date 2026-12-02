import { useEffect, useRef } from 'react';

type Dot = { x: number; y: number; vx: number; vy: number; r: number };

const LINK = 130;        // px: dots closer than this are joined by a line
const REACH = 210;       // px: the cursor draws lines to dots inside this radius
const REACH_LINKS = 5;   // ...to at most this many, nearest first
const SPEED = 0.03;      // px per ms, the most a dot drifts on either axis
const INK = '27 55 105'; // #1B3769, the brand navy

/**
 * A quiet field of slowly drifting dots joined by thin lines. The cursor never moves the dots:
 * it only draws lines to the few nearest ones, so the net reacts to the mouse without bunching
 * up around it. Decorative only: hidden from assistive tech, takes no pointer events, stands
 * still for visitors who ask for reduced motion, and stops drawing while the tab is hidden.
 */
export function NetworkBackground({ className }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let still = motion.matches;
    let paused = document.hidden;
    const pointer = { x: 0, y: 0, active: false };
    let dots: Dot[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let previous = 0;

    const line = (ax: number, ay: number, bx: number, by: number, alpha: number) => {
      context.strokeStyle = `rgb(${INK} / ${alpha.toFixed(3)})`;
      context.beginPath(); context.moveTo(ax, ay); context.lineTo(bx, by); context.stroke();
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      context.lineWidth = 1;
      for (let i = 0; i < dots.length; i += 1) {
        const a = dots[i]!;
        for (let j = i + 1; j < dots.length; j += 1) {
          const b = dots[j]!;
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (distance < LINK) line(a.x, a.y, b.x, b.y, (1 - distance / LINK) * 0.16);
        }
      }
      if (pointer.active) {
        const near = dots
          .map((dot) => ({ dot, distance: Math.hypot(dot.x - pointer.x, dot.y - pointer.y) }))
          .filter(({ distance }) => distance < REACH)
          .sort((first, second) => first.distance - second.distance)
          .slice(0, REACH_LINKS);
        for (const { dot, distance } of near) line(dot.x, dot.y, pointer.x, pointer.y, (1 - distance / REACH) * 0.5);
      }
      context.fillStyle = `rgb(${INK} / 0.45)`;
      for (const dot of dots) { context.beginPath(); context.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2); context.fill(); }
    };

    const step = (time: number) => {
      if (still || paused) { frame = 0; return; }
      const elapsed = Math.min(32, time - previous || 16);
      previous = time;
      for (const dot of dots) {
        dot.x += dot.vx * elapsed;
        dot.y += dot.vy * elapsed;
        if (dot.x < -8 || dot.x > width + 8) dot.vx *= -1;
        if (dot.y < -8 || dot.y > height + 8) dot.vy *= -1;
      }
      draw();
      frame = requestAnimationFrame(step);
    };
    const start = () => { if (!still && !paused && frame === 0) frame = requestAnimationFrame(step); };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = element.clientWidth;
      height = element.clientHeight;
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(110, Math.round((width * height) / 14000));
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 2 * SPEED,
        vy: (Math.random() - 0.5) * 2 * SPEED,
        r: 1 + Math.random() * 1.2,
      }));
      draw();
    };

    const move = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      pointer.active = true;
      if (still) draw();
    };
    const leave = () => { pointer.active = false; if (still) draw(); };
    const visibility = () => { paused = document.hidden; if (paused) stop(); else start(); };
    const preference = (event: MediaQueryListEvent) => { still = event.matches; stop(); draw(); start(); };

    resize();
    start();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', preference);
    return () => {
      stop();
      observer.disconnect();
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
      document.removeEventListener('visibilitychange', visibility);
      motion.removeEventListener('change', preference);
    };
  }, []);

  // Fixed to the viewport and painted first inside the page's own (isolated) stacking context,
  // so it sits above the page background and below everything else.
  return <canvas ref={canvas} className={className} aria-hidden="true"
    style={{ position: 'fixed', inset: 0, zIndex: -1, width: '100%', height: '100%', pointerEvents: 'none' }} />;
}
