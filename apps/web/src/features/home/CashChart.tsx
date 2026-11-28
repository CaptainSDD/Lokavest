import { useEffect, useId, useRef, useState } from 'react';
import type { CashMonth } from './cash-engine';

export default function CashChart({ months, selected, onInspect }: { months: CashMonth[]; selected: number; onInspect?: (month: number) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const id = useId();
  useEffect(() => { const node = container.current; if (!node) return; const resize = new ResizeObserver(([entry]) => { if (entry) setWidth(Math.max(240, entry.contentRect.width)); }); resize.observe(node); return () => resize.disconnect(); }, []);
  const left = 76, right = width - 16, top = 24, bottom = 260;
  const min = Math.min(0, ...months.map((month) => month.p10));
  const max = Math.max(0, ...months.map((month) => month.p90));
  const span = max - min || 1, low = min < 0 ? min - span * .06 : 0, high = max + span * .06;
  const x = (month: number) => left + month / (months.length - 1) * (right - left);
  const y = (cash: number) => bottom - (cash - low) / (high - low) * (bottom - top);
  const line = (key: 'p10' | 'p50' | 'p90') => months.map((month, index) => `${index ? 'L' : 'M'}${x(index)},${y(month[key])}`).join(' ');
  const band = `${line('p90')} ${[...months].reverse().map((month) => `L${x(month.month)},${y(month.p10)}`).join(' ')} Z`;
  const label = (value: number) => new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
  const current = months[selected]!;
  return <div className="fsim-chart" ref={container}>
    <svg viewBox={`0 0 ${width} 300`} width="100%" height="300" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>Rentang saldo kas selama {months.length - 1} bulan</title><desc id={`${id}-desc`}>P10 garis putus merah, P50 garis utuh biru, P90 garis titik biru. Garis mendatar menunjukkan nol. Nilai bulan pilihan dan tabel tersedia di bawah grafik.</desc>
      {[min, (min + max) / 2, max].filter((value, index, all) => all.indexOf(value) === index).map((value) => <g key={value}><line x1={left} x2={right} y1={y(value)} y2={y(value)} className="fsim-gridline" /><text x={left - 10} y={y(value) + 4} textAnchor="end">{label(value)}</text></g>)}
      <path d={band} className="fsim-band" /><line x1={left} x2={right} y1={y(0)} y2={y(0)} className="fsim-zero" />
      <path d={line('p10')} className="fsim-line fsim-p10" /><path d={line('p90')} className="fsim-line fsim-p90" /><path d={line('p50')} className="fsim-line fsim-p50" />
      {onInspect && <rect x={left} y={top} width={right - left} height={bottom - top} fill="transparent"
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          onInspect(Math.min(months.length - 1, Math.max(0, Math.round((event.clientX - rect.left) / rect.width * (months.length - 1)))));
        }} />}
      <line pointerEvents="none" x1={x(selected)} x2={x(selected)} y1={top} y2={bottom} className="fsim-cursor" /><circle pointerEvents="none" cx={x(selected)} cy={y(current.p50)} r="4" className="fsim-point" />
      {[0, (months.length - 1) / 2, months.length - 1].map((month) => <text key={month} x={x(month)} y="288" textAnchor="middle">B{month}</text>)}
    </svg>
  </div>;
}
