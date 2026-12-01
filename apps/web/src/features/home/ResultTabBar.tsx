import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Keeps the result tabs on one line. When they do not all fit, arrow buttons scroll the row, and the selected tab
 * is always brought into view. The arrows only help pointer users: the keyboard already moves between tabs.
 */
export default function ResultTabBar({ selected, children }: { selected: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const list = () => box.current?.querySelector<HTMLElement>('[role="tablist"]') ?? null;

  useEffect(() => {
    const node = list();
    if (!node) return;
    const measure = () => {
      const left = node.scrollLeft > 1;
      const right = node.scrollLeft + node.clientWidth < node.scrollWidth - 1;
      setMore((old) => old.left === left && old.right === right ? old : { left, right });
    };
    const resize = new ResizeObserver(measure);
    resize.observe(node);
    node.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => { resize.disconnect(); node.removeEventListener('scroll', measure); };
  }, []);

  useEffect(() => {
    list()?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected, more.left, more.right]);

  const move = (direction: 1 | -1) => { const node = list(); node?.scrollBy({ left: direction * node.clientWidth * .6, behavior: 'smooth' }); };
  const arrow = (direction: 1 | -1, label: string) => <button type="button" className="rx-scroll" tabIndex={-1} aria-label={label} onClick={() => move(direction)}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={direction > 0 ? 'm9 5 7 7-7 7' : 'm15 5-7 7 7 7'} /></svg>
  </button>;

  return <div className="rx-tabbar" ref={box}>
    {more.left && arrow(-1, 'Geser tab ke kiri')}
    {children}
    {more.right && arrow(1, 'Geser tab ke kanan')}
  </div>;
}
