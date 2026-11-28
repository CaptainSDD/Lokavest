import type { Tone } from './band-color';

/**
 * Chart building for the printed report.
 *
 * The report opens in a blank window, so nothing from the app reaches it: no
 * stylesheet, no charting library, no network. Every figure here is therefore
 * hand-built from SVG and plain HTML with literal colours, and every one has to
 * survive a print pipeline that drops background colours by default (see
 * `print-color-adjust` in report-export.ts).
 *
 * Thresholds are never decided here. Callers pass a `Tone` they obtained from
 * lib/band-color, which reads the engine's own band boundaries — this module
 * only knows what each tone looks like on paper.
 */

/** The light-theme tone ramp from styles.css, inlined because `var(--tone-*)` cannot resolve here. */
export const TONE_INK: Record<Tone, string> = {
  excellent: '#1F8A70',
  good: '#1B3769',
  fair: '#264879',
  poor: '#D65C41',
  bad: '#142033',
  neutral: '#D7E3F0',
};

export const TONE_WASH: Record<Tone, string> = {
  excellent: '#D7E3F0',
  good: '#D7E3F0',
  fair: '#D7E3F0',
  poor: '#E3A13B',
  bad: '#D7E3F0',
  neutral: '#F6F8FB',
};

export const TONE_TEXT: Record<Tone, string> = {
  excellent: '#142033',
  good: '#1B3769',
  fair: '#1B3769',
  poor: '#142033',
  bad: '#142033',
  neutral: '#142033',
};

export const INK = '#142033';
export const MUTED = '#142033';
export const RULE = '#F6F8FB';
export const TRACK = '#F6F8FB';
export const BRAND = '#1B3769';

export function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#1B3769;');
}

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));

export interface DonutOptions {
  value: number;
  /** Drawn as a lighter arc behind the value, for a score's uncertainty interval. */
  range?: [number, number];
  tone: Tone;
  /** Large text at the centre. */
  centre: string;
  /** Small text under it. */
  caption: string;
  size?: number;
}

/**
 * A ring gauge: the headline figure as a proportion of 100.
 *
 * Drawn as a full circle with a dash pattern rather than an arc path, which
 * keeps the geometry to one number and avoids the large-arc-flag trap that makes
 * hand-written arcs flip at the halfway mark. Rotated a quarter turn so it
 * starts at the top.
 */
export function donutChart({ value, range, tone, centre, caption, size = 150 }: DonutOptions): string {
  const stroke = Math.round(size * 0.12);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (clamp(value) / 100) * circumference;
  const mid = size / 2;

  // The interval arc starts where the low end of the range sits, so it reads as
  // "the answer is somewhere in here" rather than as a second score.
  const rangeArc =
    range === undefined
      ? ''
      : `<circle cx="${mid}" cy="${mid}" r="${radius}" fill="none" stroke="${TONE_WASH[tone]}" stroke-width="${stroke}"
           stroke-dasharray="${(((clamp(range[1]) - clamp(range[0])) / 100) * circumference).toFixed(2)} ${circumference.toFixed(2)}"
           stroke-dashoffset="${(-(clamp(range[0]) / 100) * circumference).toFixed(2)}" />`;

  return `<svg class="donut" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${escapeHtml(centre)} ${escapeHtml(caption)}">
    <g transform="rotate(-90 ${mid} ${mid})">
      <circle cx="${mid}" cy="${mid}" r="${radius}" fill="none" stroke="${TRACK}" stroke-width="${stroke}" />
      ${rangeArc}
      <circle cx="${mid}" cy="${mid}" r="${radius}" fill="none" stroke="${TONE_INK[tone]}" stroke-width="${stroke}"
        stroke-dasharray="${dash.toFixed(2)} ${circumference.toFixed(2)}" stroke-linecap="butt" />
    </g>
    <text x="${mid}" y="${mid - 2}" text-anchor="middle" dominant-baseline="central"
      font-size="${Math.round(size * 0.28)}" font-weight="700" fill="${TONE_INK[tone]}">${escapeHtml(centre)}</text>
    <text x="${mid}" y="${mid + Math.round(size * 0.2)}" text-anchor="middle" dominant-baseline="central"
      font-size="${Math.round(size * 0.093)}" fill="${MUTED}">${escapeHtml(caption)}</text>
  </svg>`;
}

export interface BarDatum {
  label: string;
  /** Plotted against `max`. */
  value: number;
  tone: Tone;
  /** Printed at the right instead of the raw value, when the value alone would mislead. */
  valueLabel?: string;
  /** A second line under the label. */
  note?: string;
  /** Drawn as a track with no fill, for an indicator that could not be scored. */
  empty?: boolean;
}

/**
 * A horizontal bar per row, as HTML rather than SVG: the labels are Indonesian
 * phrases that need to wrap, and text flow is the one thing HTML does better
 * than a hand-laid-out chart.
 */
export function barChart(data: readonly BarDatum[], max = 100): string {
  const rows = data
    .map((datum) => {
      const width = max <= 0 ? 0 : (clamp(datum.value, 0, max) / max) * 100;
      // An unscored indicator gets an empty track and nothing else: the reading
      // beside it already says "Belum dinilai", and a second label inside a 9px
      // track only crowds the row.
      const fill = datum.empty
        ? ''
        : `<span class="bar-fill" style="width:${width.toFixed(1)}%;background:${TONE_INK[datum.tone]}"></span>`;
      return `<div class="bar-row">
        <div class="bar-head">
          <span class="bar-label">${escapeHtml(datum.label)}</span>
          <span class="bar-value" style="color:${datum.empty ? MUTED : TONE_TEXT[datum.tone]}">${escapeHtml(
            datum.valueLabel ?? Math.round(datum.value),
          )}</span>
        </div>
        <div class="bar-track">${fill}</div>
        ${datum.note === undefined ? '' : `<p class="bar-note">${escapeHtml(datum.note)}</p>`}
      </div>`;
    })
    .join('');
  return `<div class="bar-chart">${rows}</div>`;
}

/**
 * One bar split into parts, for a total broken down by distance zone. Segments
 * under a few per cent still get a hairline of width so a small count is not
 * silently rounded out of the picture.
 */
export function stackedBar(parts: readonly { label: string; value: number; color: string }[]): string {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  if (total <= 0) return '<p class="muted">Tidak ada fasilitas yang terpetakan di sekitar titik ini.</p>';

  const fills = parts
    .filter((part) => part.value > 0)
    .map(
      (part) =>
        `<span style="width:${Math.max(1.5, (part.value / total) * 100).toFixed(1)}%;background:${part.color}"></span>`,
    )
    .join('');
  const keys = parts
    .map(
      (part) =>
        `<span class="key"><i style="background:${part.color}"></i>${escapeHtml(part.label)} · <strong>${escapeHtml(
          part.value.toLocaleString('id-ID'),
        )}</strong></span>`,
    )
    .join('');
  return `<div class="stack">${fills}</div><div class="stack-keys">${keys}</div>`;
}

/** A labelled position on a five-step scale, for a reading that is a word rather than a number. */
export function scaleMeter(steps: readonly string[], activeIndex: number, tone: Tone): string {
  const cells = steps
    .map((step, index) => {
      const active = index === activeIndex;
      return `<span class="meter-step" style="background:${active ? TONE_INK[tone] : TRACK};color:${
        active ? '#FFFFFF' : MUTED
      }">${escapeHtml(step)}</span>`;
    })
    .join('');
  return `<div class="meter">${cells}</div>`;
}

export interface RangeMonth {
  month: number;
  p10: number;
  p50: number;
  p90: number;
}

const compactRupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 }).format(value);

/**
 * Cash balance over time: the P10–P90 band with the P50 line, in rupiah.
 * Hand-built SVG like the other figures here. The zero line is always drawn so a
 * negative balance is visible as such.
 */
export function cashRangeChart(months: readonly RangeMonth[]): string {
  if (months.length < 2) return '<p class="muted">Tidak tersedia.</p>';
  const width = 640;
  const height = 260;
  const left = 64;
  const right = width - 14;
  const top = 14;
  const bottom = height - 30;
  const min = Math.min(0, ...months.map((m) => m.p10));
  const max = Math.max(0, ...months.map((m) => m.p90));
  const span = max - min || 1;
  const low = min < 0 ? min - span * 0.06 : 0;
  const high = max + span * 0.06;
  const x = (i: number) => left + (i / (months.length - 1)) * (right - left);
  const y = (v: number) => bottom - ((v - low) / (high - low)) * (bottom - top);
  const line = (key: 'p10' | 'p50' | 'p90') =>
    months.map((m, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(m[key]).toFixed(1)}`).join(' ');
  const band = `${line('p90')} ${[...months]
    .reverse()
    .map((m, i) => `L${x(months.length - 1 - i).toFixed(1)},${y(m.p10).toFixed(1)}`)
    .join(' ')} Z`;
  const ticks = [min, (min + max) / 2, max].filter((v, i, all) => all.indexOf(v) === i);
  const grid = ticks
    .map(
      (v) =>
        `<line x1="${left}" x2="${right}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="${RULE}" stroke-width="1" />
         <text x="${left - 8}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="${MUTED}">${escapeHtml(compactRupiah(v))}</text>`,
    )
    .join('');
  const last = months.length - 1;
  const xLabels = [0, Math.round(last / 2), last]
    .map((i) => `<text x="${x(i).toFixed(1)}" y="${height - 10}" text-anchor="middle" font-size="9" fill="${MUTED}">B${months[i]!.month}</text>`)
    .join('');
  return `<svg class="cash-range" viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Rentang saldo kas ${last} bulan: konservatif P10, moderat P50, optimistis P90">
    ${grid}
    <path d="${band}" fill="${BRAND}" fill-opacity="0.10" />
    <line x1="${left}" x2="${right}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3" />
    <path d="${line('p10')}" fill="none" stroke="#D65C41" stroke-width="1.6" stroke-dasharray="5 3" />
    <path d="${line('p90')}" fill="none" stroke="#1F8A70" stroke-width="1.6" stroke-dasharray="2 3" />
    <path d="${line('p50')}" fill="none" stroke="${BRAND}" stroke-width="2.4" />
    ${xLabels}
  </svg>
  <div class="stack-keys"><span class="key"><i style="background:#D65C41"></i>Konservatif (P10)</span><span class="key"><i style="background:${BRAND}"></i>Moderat (P50)</span><span class="key"><i style="background:#1F8A70"></i>Optimistis (P90)</span><span class="key">Garis putus-putus hitam = kas nol</span></div>`;
}
