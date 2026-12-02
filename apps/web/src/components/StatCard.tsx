import { useId, useState, type ReactNode } from 'react';
import './stat-card.css';

export type StatTone = 'good' | 'warn' | 'bad' | 'neutral';

export type StatCardProps = {
  label: string;
  /** A second, quieter line under the title, such as the indicator's English name. */
  subtitle?: string;
  /** Small picture beside the title, so the cards can be told apart at a glance. */
  icon?: ReactNode;
  value: string;
  /** Technical definition, opened from the "i" button. */
  tooltip: string;
  /** One plain-language line under the number. */
  interpretation: string;
  /** Short status chip. The text carries the meaning; colour only reinforces it. */
  chip?: string;
  tone?: StatTone;
  /** Dimmed styling for values the engine could not compute. */
  unavailable?: boolean;
  rows?: { label: string; value: string }[];
  note?: ReactNode;
};

/** A single headline number with its definition and reading. */
export function StatCard({ label, subtitle, icon, value, tooltip, interpretation, chip, tone = 'neutral', unavailable = false, rows, note }: StatCardProps) {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  return <article className={`stat-card is-${tone}${unavailable ? ' is-unavailable' : ''}`}>
    <header className="stat-card-head">
      {icon}
      <h3>{label}</h3>
      <span className="stat-card-tip">
        <button type="button" className="stat-card-info" aria-label={`Arti ${label}`} aria-expanded={open} aria-describedby={open ? tipId : undefined}
          onClick={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
          onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
          <svg width="24" height="24" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true">
            <circle cx="256" cy="256" r="232.5" fill="none" stroke="currentColor" strokeWidth="47" />
            <circle cx="256" cy="140" r="31" />
            <rect x="232.5" y="217" width="47" height="186" rx="23.5" />
          </svg>
        </button>
        {open && <span role="tooltip" id={tipId} className="stat-card-tooltip">{tooltip}</span>}
      </span>
    </header>
    {subtitle && <p className="stat-card-sub">{subtitle}</p>}
    {/* The answer and its verdict read as one line: the figure first, the status beside it. */}
    <div className="stat-card-result">
      <p className="stat-card-value">{value}</p>
      {chip && <span className="stat-card-chip">{chip}</span>}
    </div>
    {interpretation && <p className="stat-card-reading">{interpretation}</p>}
    {rows && <dl className="stat-card-rows">{rows.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>}
    {note && <p className="stat-card-note">{note}</p>}
  </article>;
}
