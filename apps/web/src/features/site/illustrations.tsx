import type { CSSProperties } from 'react';
import { Icon } from './icons';

/**
 * Small mock-UI illustrations (highseat pattern): each one shows what a step or a term
 * looks like instead of describing it. Pure SVG/CSS; animations start when the parent
 * `.lv-reveal` gains `is-in`, and the resting style is the finished picture, so reduced
 * motion shows the end state.
 */

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

function Chip({ children, tone = 'light', className = '' }: { children: React.ReactNode; tone?: 'light' | 'warm'; className?: string }) {
  return <span className={`lv-float-chip is-${tone} ${className}`}>{children}</span>;
}

/* ——— Istilah ——— */

export function VizFan() {
  return <div className="lv-viz-fan">
    <svg viewBox="0 0 300 150" aria-hidden="true">
      <path d="M12 96 C 90 86, 170 50, 250 24 L250 128 C 170 120, 90 108, 12 96 Z" className="lv-vf-band" />
      <path d="M12 96 C 90 86, 170 50, 250 24" className="lv-vf-line is-p90 lv-draw" pathLength={1} />
      <path d="M12 96 C 90 94, 170 80, 250 72" className="lv-vf-line is-p50 lv-draw" pathLength={1} />
      <path d="M12 96 C 90 102, 170 116, 250 128" className="lv-vf-line is-p10 lv-draw" pathLength={1} />
      <text x="256" y="28">BAGUS</text><text x="256" y="76">TENGAH</text><text x="256" y="132">BERAT</text>
    </svg>
    <Chip tone="warm" className="is-tl">Rencanakan modal dari <b>P10</b></Chip>
  </div>;
}

export function VizBreakEven() {
  const need = 14;
  return <div className="lv-viz-impas">
    <div className="lv-vi-people">
      {Array.from({ length: 20 }, (_, i) => <span key={i} className={i < need ? 'is-need' : 'is-extra'} style={v({ '--i': i })}><Icon name="person" size={24} /></span>)}
    </div>
    <Chip className="is-br">Impas · <b>{need} orang/hari</b></Chip>
  </div>;
}

export function VizPayback() {
  const cols = [8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96];
  const line = 62; // modal awal, as a share of the box height
  const hit = cols.findIndex((c) => c >= line);
  return <div className="lv-viz-payback">
    <div className="lv-vp-cols">
      {cols.map((c, i) => <span key={i} className={i === hit ? 'is-hit' : i > hit ? 'is-after' : ''} style={v({ '--h': `${c}%`, '--i': i })} />)}
      <span className="lv-vp-line" style={v({ '--at': `${line}%` })}><em>MODAL AWAL</em></span>
    </div>
    <Chip tone="warm" className="is-tl">Balik modal · <b>bulan {hit + 1}</b></Chip>
  </div>;
}

export function VizCashOut() {
  const out = new Set([2, 5, 8]);
  return <div className="lv-viz-cash">
    <div className="lv-vc-grid">{Array.from({ length: 10 }, (_, i) => <span key={i} className={out.has(i) ? 'is-out' : ''} style={v({ '--i': [...out].indexOf(i) })}><Icon name="wallet" size={30} /></span>)}</div>
    <p className="lv-vc-big"><b>3</b> dari 10</p>
    <Chip className="is-br">Peluang kas habis <b>30%</b></Chip>
  </div>;
}
