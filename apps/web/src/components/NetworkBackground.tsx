import { useEffect, useRef } from 'react';

type Dot = { x: number; y: number; vx: number; vy: number; r: number };

const LINK = 130;        // px: dots closer than this are joined by a line
const REACH = 200;       // px: dots inside this radius of the cursor lean toward it and join it
const PULL = 0.018;      // how strongly a dot near the cursor drifts toward it
const INK = '27 55 105'; // #1B3769, the brand navy

/**
 * A quiet field of drifting dots joined by thin lines. Near the cursor the dots gather,
 * link up with each other more and draw lines to the pointer, so the net "looks at" the mouse.
 * Decorative only: hidden from assistive tech, takes no pointer events, and stands still
 * for visitors who ask for reduced motion.
 */
export function NetworkBackground({ className, strength = 1 }: { className?: string; /** >1 draws darker, for busy backdrops such as a map. */ strength?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pointer = { x: -9999, y: -9999, active: false };
    let dots: Dot[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = element.clientWidth;
      height = element.clientHeight;
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(140, Math.round((width * height) / 11000));
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: 1 + Math.random() * 1.6,
      }));
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      for (const dot of dots) {
        if (!still) {
          const dx = pointer.x - dot.x;
          const dy = pointer.y - dot.y;
          const distance = Math.hypot(dx, dy);
          if (pointer.active && distance < REACH && distance > 1) {
            dot.vx += (dx / distance) * PULL;
            dot.vy += (dy / distance) * PULL;
          }
          // Friction keeps the drift calm, and a floor speed keeps the field alive.
          dot.vx *= 0.985;
          dot.vy *= 0.985;
          if (Math.hypot(dot.vx, dot.vy) < 0.12) { dot.vx += (Math.random() - 0.5) * 0.05; dot.vy += (Math.random() - 0.5) * 0.05; }
          dot.x += dot.vx;
          dot.y += dot.vy;
          if (dot.x < 0 || dot.x > width) dot.vx *= -1;
          if (dot.y < 0 || dot.y > height) dot.vy *= -1;
          dot.x = Math.max(0, Math.min(width, dot.x));
          dot.y = Math.max(0, Math.min(height, dot.y));
        }
      }
      context.lineWidth = 1;
      for (let i = 0; i < dots.length; i += 1) {
        const a = dots[i]!;
        const nearA = pointer.active ? Math.max(0, 1 - Math.hypot(pointer.x - a.x, pointer.y - a.y) / REACH) : 0;
        for (let j = i + 1; j < dots.length; j += 1) {
          const b = dots[j]!;
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (distance > LINK) continue;
          // Lines are faint far from the cursor and brighten as they come into its reach.
          const alpha = Math.min(1, (1 - distance / LINK) * (0.12 + nearA * 0.45) * strength);
          context.strokeStyle = `rgb(${INK} / ${alpha.toFixed(3)})`;
          context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke();
        }
        if (nearA > 0) {
          context.strokeStyle = `rgb(${INK} / ${Math.min(1, nearA * 0.55 * strength).toFixed(3)})`;
          context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(pointer.x, pointer.y); context.stroke();
        }
        context.fillStyle = `rgb(${INK} / ${Math.min(1, (0.35 + nearA * 0.5) * strength).toFixed(3)})`;
        context.beginPath(); context.arc(a.x, a.y, a.r + nearA * 1.2, 0, Math.PI * 2); context.fill();
      }
      if (!still) frame = requestAnimationFrame(draw);
    };

    const move = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      pointer.active = true;
    };
    const leave = () => { pointer.active = false; };

    resize();
    draw();
    const observer = new ResizeObserver(() => { resize(); if (still) draw(); });
    observer.observe(element);
    if (!still) {
      window.addEventListener('pointermove', move, { passive: true });
      document.documentElement.addEventListener('pointerleave', leave);
      window.addEventListener('blur', leave);
    }
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
    };
  }, [strength]);

  // Fixed to the viewport and painted first inside the page's own (isolated) stacking context,
  // so it sits above the page background and below everything else.
  return <canvas ref={canvas} className={className} aria-hidden="true"
    style={{ position: 'fixed', inset: 0, zIndex: -1, width: '100%', height: '100%', pointerEvents: 'none' }} />;
}
