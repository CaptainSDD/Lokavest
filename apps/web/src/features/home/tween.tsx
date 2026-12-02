import { useEffect, useRef, useState } from 'react';

/** A number that counts up or down to its new value in under a second, so a changed figure is seen changing. */
export function useTween(target: number, ms = 650) {
  // Starts at 0, so a figure that appears for the first time counts up too.
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (still || from.current === target) { from.current = target; setShown(target); return; }
    const start = performance.now();
    const origin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const value = origin + (target - origin) * (1 - (1 - t) ** 3);
      from.current = value;
      setShown(value);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);
  return shown;
}

/** The counting digits are hidden from screen readers, which get the final value once. */
export function Tween({ value, format }: { value: number; format: (value: number) => string }) {
  const shown = useTween(value);
  return <><span aria-hidden="true">{format(Math.round(shown))}</span><span className="visually-hidden">{format(value)}</span></>;
}
