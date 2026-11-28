import type { CSSProperties } from 'react';
import { Icon, type IconName } from './icons';

/**
 * Small mock-UI illustrations (highseat pattern): each one shows what a step or a term
 * looks like instead of describing it. Pure SVG/CSS; animations start when the parent
 * `.lv-reveal` gains `is-in`, and the resting style is the finished picture, so reduced
 * motion shows the end state.
 */

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

const CATEGORIES: [IconName, string][] = [
  ['laundry', 'Laundry'], ['beverages', 'Kopi'], ['food', 'Warung'], ['stationery', 'Fotokopi'],
  ['minimarket', 'Minimarket'], ['salon', 'Salon'], ['pharmacy', 'Apotek'],
];

function Chip({ children, tone = 'light', className = '' }: { children: React.ReactNode; tone?: 'light' | 'warm'; className?: string }) {
  return <span className={`lv-float-chip is-${tone} ${className}`}>{children}</span>;
}

export function MockCategories() {
  return <div className="lv-mock-cats">
    {CATEGORIES.map(([icon, label], i) => <span key={icon} className={`lv-mock-cat ${i === 0 ? 'is-picked' : ''}`} style={v({ '--i': i })}><Icon name={icon} size={14} />{label}</span>)}
  </div>;
}

export function MockMap() {
  return <div className="lv-mock-map">
    <svg viewBox="0 0 240 120" aria-hidden="true">
      <path d="M0 70 L240 52 M0 20 L240 100 M60 0 L90 120 M170 0 L150 120 M0 104 L120 86" className="lv-mm-road is-major" />
      <path d="M30 0 L40 120 M120 0 L126 120 M200 0 L214 120 M0 40 L240 30 M0 88 L240 80" className="lv-mm-road" />
    </svg>
    <span className="lv-mock-pin"><Icon name="pin" size={26} /></span>
  </div>;
}

export function MockCustomers() {
  return <div className="lv-mock-range">
    <div className="lv-mr-people">{Array.from({ length: 10 }, (_, i) => <Icon key={i} name="person" size={16} className={i >= 3 && i < 7 ? 'is-on' : ''} />)}</div>
    <div className="lv-mr-track"><span className="lv-mr-band" /><i style={v({ '--at': '30%' })} /><i style={v({ '--at': '70%' })} /></div>
    <div className="lv-mr-scale"><span>0</span><span>SEPI</span><span>RAMAI</span><span>40</span></div>
  </div>;
}

export function MockCosts() {
  const rows: [string, string][] = [['Mesin cuci', 'Rp18 jt'], ['Sewa / bulan', 'Rp1,5 jt'], ['Listrik / bulan', 'Rp600 rb']];
  return <div className="lv-mock-costs">
    {rows.map(([k, val], i) => <div key={k} className="lv-mc-row" style={v({ '--i': i })}><span>{k}</span><span className="lv-dots" aria-hidden="true" /><b>{val}</b></div>)}
  </div>;
}

export function MockFunding() {
  return <div className="lv-mock-fund">
    <div className="lv-mf-bar"><span className="lv-mf-own" /><span className="lv-mf-loan" /></div>
    <div className="lv-mf-legend"><span><i className="is-own" />Uang sendiri 70%</span><span><i className="is-loan" />Pinjaman 30%</span></div>
  </div>;
}

export function MockFan() {
  return <div className="lv-mock-fan">
    <svg viewBox="0 0 240 110" aria-hidden="true">
      <path d="M10 70 C 70 60, 140 30, 230 12 L230 92 C 140 92, 70 84, 10 70 Z" className="lv-mfan-band" />
      <path d="M10 70 C 70 70, 140 52, 230 46" className="lv-mfan-mid lv-draw" pathLength={1} />
      <path d="M0 74 H240" className="lv-mfan-zero" />
    </svg>
  </div>;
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
