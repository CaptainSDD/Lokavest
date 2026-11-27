import { useId, type ReactNode } from 'react';
import './slider-row.css';

export type SliderRowProps = {
  label: string;
  /** Current value, in the slider's own unit. */
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** Value the reset button returns to. Defaults to 0. */
  defaultValue?: number;
  /** Text shown for the current value, for example "+10%". */
  format?: (value: number) => string;
  /** Plain-language help under the slider. */
  hint?: ReactNode;
};

const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)}%`;

/** A labelled range input with its live value and a reset button. */
export function SliderRow({ label, value, min, max, step, onChange, defaultValue = 0, format = signed, hint }: SliderRowProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return <div className="slider-row">
    <div className="slider-row-head">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id} className="slider-row-value">{format(value)}</output>
      <button type="button" className="slider-row-reset" disabled={value === defaultValue} onClick={() => onChange(defaultValue)} aria-label={`Atur ulang ${label}`}>Atur ulang</button>
    </div>
    <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={format(value)} aria-describedby={hint ? hintId : undefined} onChange={(event) => onChange(Number(event.target.value))} />
    <div className="slider-row-scale" aria-hidden="true"><span>{format(min)}</span><span>{format(max)}</span></div>
    {hint && <p id={hintId} className="slider-row-hint">{hint}</p>}
  </div>;
}
