import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { LocationSignalSnapshot } from './plans';
// The gauge also appears on the review step and the dashboard, so it brings its own styles (all fl-* scoped).
import './location-step.css';

/**
 * Result and loading pictures for the location step, drawn in the landing page's language:
 * the score gauge from FeatureViz (arc sweeps, number counts up), pixel cells for data
 * confidence, rival squares for equivalent competitors, and the hero's "menelusuri jalan"
 * trace while the analysis runs. The finished drawing is the resting style, so reduced motion
 * (handled globally in home.css) shows the end state.
 */

const css = (vars: Record<string, string | number>) => vars as CSSProperties;
const clamp = (value: number) => Math.min(100, Math.max(0, value));

function useCountUp(target: number, duration = 1200) {
  const [value, setValue] = useState(() => reducedMotion() ? target : 0);
  useEffect(() => {
    if (reducedMotion()) { setValue(target); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}
function reducedMotion() { return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true; }

export function LocationScore({ signal, action }: { signal: LocationSignalSnapshot; action?: ReactNode }) {
  const score = clamp(signal.score);
  const [low, high] = [clamp(Math.min(...signal.scoreRange)), clamp(Math.max(...signal.scoreRange))];
  const shown = useCountUp(Math.round(score));
  const angle = Math.PI - (Math.PI * score) / 100;
  const dot = { x: 110 + 88 * Math.cos(angle), y: 112 - 88 * Math.sin(angle) };
  const confidence = clamp(signal.confidence);
  const litCells = Math.round(confidence / 10);
  const rivals = Math.max(0, signal.equivalentCompetitors);
  const rivalSquares = Math.min(10, Math.ceil(rivals));
  const rivalText = rivals.toLocaleString('id-ID', { maximumFractionDigits: 1 });

  return <div className="fl-score" aria-label="Hasil analisis lokasi" role="group">
    {action ? <div className="fl-score-head"><p className="fl-score-title">Skor potensi lokasi</p>{action}</div> : <p className="fl-score-title">Skor potensi lokasi</p>}
    <div className="fl-gauge">
      <svg viewBox="0 0 220 124" aria-hidden="true">
        <path className="fl-gauge-track" d="M22 112A88 88 0 0 1 198 112" pathLength={100} />
        <path className="fl-gauge-band" d="M22 112A88 88 0 0 1 198 112" pathLength={100} style={css({ strokeDasharray: `0 ${low} ${Math.max(high - low, 0.5)} 100` })} />
        <path className="fl-gauge-arc" d="M22 112A88 88 0 0 1 198 112" pathLength={100} style={css({ '--s': score, strokeDasharray: `${score} 200` })} />
        <circle className="fl-gauge-dot" cx={dot.x} cy={dot.y} r="7" />
        <text className="fl-gauge-end" x="22" y="123" textAnchor="middle">0</text>
        <text className="fl-gauge-end" x="198" y="123" textAnchor="middle">100</text>
      </svg>
      <p className="fl-gauge-value"><strong>{Math.round(shown)}</strong><span>dari 100</span></p>
      <span className="visually-hidden">Skor {Math.round(score)} dari 100, kisaran {low} sampai {high}.</span>
    </div>
    <p className="fl-score-headline">{signal.headline}</p>
    <dl className="fl-score-facts">
      <div>
        <dt><i className="fl-swatch is-band" aria-hidden="true" />Kisaran skor</dt>
        <dd><b className="fl-fact-value">{low}–{high}</b><span className="fl-fact-note">Skor bisa bergeser dalam rentang ini karena data peta tidak sempurna.</span></dd>
      </div>
      <div>
        <dt>Keyakinan data</dt>
        <dd><b className="fl-fact-value">{Math.round(confidence)}<small>/100</small></b>
          <span className="fl-cells" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < litCells ? 'is-on' : ''} style={css({ '--i': i })} />)}</span>
          <span className="fl-fact-note">Seberapa lengkap data fasilitas di sekitar titik.</span></dd>
      </div>
      <div>
        <dt>Pesaing setara</dt>
        <dd><b className="fl-fact-value">{rivalText}</b>
          <span className="fl-rivals" aria-hidden="true">{Array.from({ length: rivalSquares }, (_, i) => <i key={i} className={i + 1 > rivals ? 'is-part' : ''} style={css({ '--i': i })} />)}{rivals > 10 && <b>+</b>}</span>
          <span className="fl-fact-note">Toko sejenis di sekitar, dibobot jarak dan kemiripan.</span></dd>
      </div>
    </dl>
  </div>;
}

/** Shown while the analysis runs: roads traced outward from the pin, as in the landing hero. */
export function LocationTracing() {
  const roads = ['M60 60L60 8', 'M60 60L108 44', 'M60 60L104 96', 'M60 60L70 112', 'M60 60L18 100', 'M60 60L10 52', 'M60 60L28 14', 'M60 60L92 12'];
  return <div className="fl-tracing" role="status">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle className="fl-trace-ring" cx="60" cy="60" r="18" />
      <circle className="fl-trace-ring" cx="60" cy="60" r="36" />
      <circle className="fl-trace-ring" cx="60" cy="60" r="54" />
      {roads.map((d, i) => <path key={d} className="fl-trace-road" d={d} pathLength={1} style={css({ '--i': i })} />)}
      <circle className="fl-trace-wave" cx="60" cy="60" r="10" />
      <circle className="fl-trace-core" cx="60" cy="60" r="5" />
    </svg>
    <div>
      <p><strong>Menelusuri sekitar titik</strong></p>
      <p>Menghitung fasilitas dan pesaing dalam radius 300 m, 800 m, dan 1,5 km.</p>
    </div>
  </div>;
}
