import { useEffect, useId, useRef, useState } from 'react';
import type { CashMonth } from './cash-engine';

export default function CashChart({ months, selected, onInspect, height = 300, animate = false }: { months: CashMonth[]; selected: number; onInspect?: (month: number) => void; height?: number; animate?: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hovering, setHovering] = useState(false);
  const [visible, setVisible] = useState(false);
  const id = useId();
  useEffect(() => { const node = container.current; if (!node) return; const resize = new ResizeObserver(([entry]) => { if (entry) setWidth(Math.max(240, entry.contentRect.width)); }); resize.observe(node); return () => resize.disconnect(); }, []);
  useEffect(() => {
    const node = container.current;
    if (!animate || !node) return;
    if (!('IntersectionObserver' in window)) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { threshold: 0.2 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [animate]);
  const left = 70, right = width - 16, top = 24, bottom = height - 40;
  const min = Math.min(0, ...months.map((month) => month.p10));
  const max = Math.max(0, ...months.map((month) => month.p90));
  const span = max - min || 1, low = min < 0 ? min - span * .06 : 0, high = max + span * .06;
  const x = (month: number) => left + month / (months.length - 1) * (right - left);
  const y = (cash: number) => bottom - (cash - low) / (high - low) * (bottom - top);
  const line = (key: 'p10' | 'p50' | 'p90') => months.map((month, index) => `${index ? 'L' : 'M'}${x(index)},${y(month[key])}`).join(' ');
  const band = `${line('p90')} ${[...months].reverse().map((month) => `L${x(month.month)},${y(month.p10)}`).join(' ')} Z`;
  const label = (value: number) => new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
  const current = months[selected]!;
  const tooltipLeft = Math.max(8, Math.min(width - 152, x(selected) + 12));
  return <div className={`fsim-chart${animate ? ' fsim-chart--animated' : ''}${visible ? ' is-visible' : ''}`} ref={container} onPointerLeave={() => setHovering(false)}>
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>Perkiraan uang tunai selama {months.length - 1} bulan</title><desc id={`${id}-desc`}>Garis putus merah: saat kurang laku. Garis utuh biru: biasanya. Garis titik hijau: saat laris. Garis mendatar menunjukkan nol.</desc>
      {[min, (min + max) / 2, max].filter((value, index, all) => all.indexOf(value) === index).map((value) => <g key={value}><line x1={left} x2={right} y1={y(value)} y2={y(value)} className="fsim-gridline" /><text x={left - 10} y={y(value) + 4} textAnchor="end">{label(value)}</text></g>)}
      <path d={band} className="fsim-band" /><line x1={left} x2={right} y1={y(0)} y2={y(0)} className="fsim-zero" />
      <path d={line('p10')} pathLength="1" className="fsim-line fsim-p10" /><path d={line('p90')} pathLength="1" className="fsim-line fsim-p90" /><path d={line('p50')} pathLength="1" className="fsim-line fsim-p50" />
      {onInspect && <rect x={left} y={top} width={right - left} height={bottom - top} fill="transparent"
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setHovering(event.pointerType === 'mouse');
          onInspect(Math.min(months.length - 1, Math.max(0, Math.round((event.clientX - rect.left) / rect.width * (months.length - 1)))));
        }} />}
      {onInspect && <><line pointerEvents="none" x1={x(selected)} x2={x(selected)} y1={top} y2={bottom} className="fsim-cursor" /><circle pointerEvents="none" cx={x(selected)} cy={y(current.p50)} r="4" className="fsim-point" /></>}
      {[0, (months.length - 1) / 2, months.length - 1].map((month) => <text key={month} x={x(month)} y={height - 12} textAnchor="middle">Bln {month}</text>)}
    </svg>
    {hovering && <div className="fsim-chart-tooltip" aria-hidden="true" style={{ left: tooltipLeft, top: Math.max(10, Math.min(height - 110, y(current.p50) - 48)) }}>
      <strong>Bulan {selected}</strong>
      <dl>{(['p10', 'p50', 'p90'] as const).map((key) => <div key={key}><dt>{({ p10: 'Sepi', p50: 'Biasa', p90: 'Laris' })[key]}</dt><dd>Rp{label(current[key])}</dd></div>)}</dl>
    </div>}
  </div>;
}
