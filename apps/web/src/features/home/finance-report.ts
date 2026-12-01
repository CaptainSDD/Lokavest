import { FINANCE_MODEL_VERSION, buildFinanceNarrative, narrativeIsSafe, type FinanceNarrative } from '@framing/scoring';
import { BRAND, MUTED, RULE, TONE_INK, cashRangeChart, escapeHtml } from '../../lib/report-charts';
import { formatCoordinate } from '../../lib/format';
import { STYLES } from '../../lib/report-export';
import type { Tone } from '../../lib/band-color';
import { CASH_PATHS, type CashInput, type CashResult } from './cash-engine';
import { costKeys, costSource, type CostKey } from './costs';
import { salesSource } from './sales';
import { fundingSummary } from './funding';
import { buildFinanceSummary } from './narrative-summary';
import type { Plan } from './plans';
import { UNAVAILABLE, buildMetricCards, type MetricTone } from './result-metrics';
import { buildStress, stressMetricRows, type StressSettings, type StressView } from './stress-view';

/**
 * The financial PDF (US-12). Same mechanism as the location report: one
 * self-contained HTML document written into a blank window, saved as PDF with
 * the browser's print dialog, so nothing is uploaded and the file stays small.
 *
 * Every number comes from the same `CashResult` / `StressView` the results
 * page renders (AGENTS.md: UI, PDF and narrative share one calculation). An
 * unavailable value prints "Tidak tersedia", never 0.
 */

export type ReportNarrative = { narrative: FinanceNarrative; source: 'ai' | 'template' } | null;

export interface FinanceReportData {
  plan: Pick<Plan, 'name' | 'category' | 'location' | 'coordinates' | 'signal'>;
  input: CashInput;
  settings: StressSettings;
  result: CashResult;
  horizon: number;
  stress: StressView;
  narrative: ReportNarrative;
  generatedAt: Date;
}

/**
 * Collects the report's inputs. `shown` is the narrative currently on screen;
 * while it is still loading (null) the deterministic template is used and
 * labelled as such, so the PDF never claims AI text that was not produced.
 */
export function buildFinanceReportData(args: {
  plan: Plan;
  input: CashInput;
  settings: StressSettings;
  result: CashResult;
  shown: FinanceNarrative | null;
  stress?: StressView;
  now?: Date;
}): FinanceReportData {
  const { plan, input, settings, result } = args;
  const stress = args.stress ?? buildStress(input, settings, result.finance);
  const horizon = settings.months;
  const summary = buildFinanceSummary({ category: plan.category, signal: plan.signal, sales: input.sales, salesChange: settings.salesChange, result, horizon, stress });
  let narrative: ReportNarrative = null;
  if (summary) {
    const chosen = args.shown && narrativeIsSafe(args.shown, summary) ? args.shown : buildFinanceNarrative(summary);
    narrative = { narrative: chosen, source: chosen.generatedBy };
  }
  return { plan, input, settings, result, horizon, stress, narrative, generatedAt: args.now ?? new Date() };
}

const rupiah = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const signed = (value: number) => (value > 0 ? `+${value}%` : `${value}%`);
const e = escapeHtml;

const COST_LABELS: Record<CostKey, string> = {
  equipment: 'Peralatan (sebelum buka)',
  renovation: 'Renovasi dan persiapan (sebelum buka)',
  deposit: 'Uang jaminan sewa (sebelum buka)',
  hpp: 'Biaya bahan per pembeli',
  rent: 'Sewa per bulan',
  wages: 'Gaji per bulan',
  utilities: 'Listrik dan air per bulan',
  internet: 'Internet per bulan',
  other: 'Biaya rutin lainnya per bulan',
};
const METRIC_TONE: Record<MetricTone, Tone> = { good: 'excellent', warn: 'poor', bad: 'poor', neutral: 'neutral' };

function chapter(title: string, lead: string, body: string): string {
  return `<section class="chapter"><h2>${e(title)}</h2>${lead ? `<p class="lead">${e(lead)}</p>` : ''}${body}</section>`;
}

function facts(rows: readonly [string, string][]): string {
  return `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>`;
}

function table(head: readonly string[], rows: readonly (readonly string[])[], numericFrom = 1): string {
  const cell = (tag: 'th' | 'td', text: string, i: number) => `<${tag}${i >= numericFrom ? ' class="num"' : ''}>${e(text)}</${tag}>`;
  return `<table><thead><tr>${head.map((h, i) => cell('th', h, i)).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => cell('td', c, i)).join('')}</tr>`).join('')}</tbody></table>`;
}

function cover(d: FinanceReportData): string {
  const generated = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short' }).format(d.generatedAt);
  return `<header class="cover">
    <div class="cover-brand"><span class="cover-mark">LOKAVEST</span><span class="cover-kind">Laporan keuangan usaha</span></div>
    <h1>${e(d.plan.name)}</h1>
    <p class="cover-meta">${e(d.plan.category)} · ${e(d.plan.location)} · Dibuat ${e(generated)}</p>
  </header>`;
}

function identityChapter(d: FinanceReportData): string {
  const { plan } = d;
  const rows: [string, string][] = [
    ['Nama usaha', plan.name],
    ['Jenis usaha', plan.category],
    ['Lokasi', plan.location],
    ['Koordinat', plan.coordinates ? formatCoordinate(plan.coordinates) : UNAVAILABLE],
  ];
  const s = plan.signal;
  if (s) {
    rows.push(['Skor lokasi', `${Math.round(s.score)}/100 (rentang ${Math.round(s.scoreRange[0])}–${Math.round(s.scoreRange[1])})`]);
    rows.push(['Kelengkapan data lokasi', `${Math.round(s.confidence)}%`]);
  } else {
    rows.push(['Skor lokasi', UNAVAILABLE], ['Kelengkapan data lokasi', UNAVAILABLE]);
  }
  return chapter('Usaha dan lokasi', 'Identitas rencana dan hasil analisis lokasi yang tersedia.', facts(rows) + (s ? `<p>${e(s.headline)}</p>${s.confidence < 60 ? '<p class="notice">Data lokasi terbatas. Periksa isian ini langsung di lapangan.</p>' : ''}` : '<p class="muted">Tanpa data lokasi. Perkiraan pembeli memakai isian rencana.</p>'));
}

function assumptionsChapter(d: FinanceReportData): string {
  const { sales, costs, funding } = d.input;
  const { settings, result } = d;
  const fund = fundingSummary(funding, result.investment);
  const salesRows: string[][] = [
    ['Harga jual rata-rata', rupiah(sales.price), salesSource(sales, 'price')],
    ['Pembeli per hari (sepi–ramai)', `${sales.customersLow.toLocaleString('id-ID')}–${sales.customersHigh.toLocaleString('id-ID')}`, [salesSource(sales, 'customersLow'), salesSource(sales, 'customersHigh')].join(' / ')],
    ['Hari buka per bulan', String(sales.days), salesSource(sales, 'days')],
    ['Waktu sampai penjualan normal', sales.rampMonths ? `${sales.rampMonths} bulan` : 'Tidak ada', sales.rampMonths ? 'Dari analisis lokasi' : 'Tidak diterapkan'],
  ];
  const costRows = costKeys.map((key) => [COST_LABELS[key], rupiah(costs[key]), costSource(costs, key)]);
  const fundRows: string[][] = [
    ['Modal', rupiah(funding.ownCapital), 'Diisi pengguna'],
    ['Pinjaman', funding.usesLoan ? rupiah(funding.principal) : 'Tidak ada', 'Diisi pengguna'],
  ];
  if (funding.usesLoan) fundRows.push(['Bunga dan lama cicilan', `${funding.annualRate.toLocaleString('id-ID')}% per tahun / ${funding.months} bulan`, 'Diisi pengguna'], ['Cicilan per bulan', rupiah(fund.installment), 'Dihitung']);
  fundRows.push(['Uang tunai setelah biaya sebelum buka', rupiah(result.startingCash), 'Dihitung']);
  fundRows.push(['Versi cara hitung', FINANCE_MODEL_VERSION, 'Mesin Lokavest']);
  const changed = settings.salesChange !== 0 || (settings.priceChange ?? 0) !== 0 || (settings.fixedChange ?? 0) !== 0;
  const scenario = changed
    ? `<p class="notice">Uji coba yang aktif saat laporan dibuat: pembeli ${e(signed(settings.salesChange))}, harga jual ${e(signed(settings.priceChange ?? 0))}, biaya rutin ${e(signed(settings.fixedChange ?? 0))}. Semua hasil di laporan ini sudah memakai uji coba tersebut.</p>`
    : '<p class="muted">Tanpa uji coba: pembeli, harga, dan biaya rutin sama dengan isian tersimpan.</p>';
  const example = sales.source === 'example' || costs.source === 'example'
    ? '<p class="notice">Sebagian isian berawal dari angka sementara. Asal setiap angka tertera pada tabel.</p>' : '';
  return chapter('Isian dan asal angkanya', 'Setiap angka berasal dari isian pengguna, angka sementara, atau analisis lokasi, sesuai kolom asal.',
    `${scenario}${example}<h3>Penjualan</h3>${table(['Isian', 'Nilai', 'Asal angka'], salesRows, 1)}<h3>Biaya</h3>${table(['Biaya', 'Nilai', 'Asal angka'], costRows, 1)}<h3>Modal dan pinjaman</h3>${table(['Modal', 'Nilai', 'Asal angka'], fundRows, 1)}`);
}

function metricsChapter(d: FinanceReportData): string {
  const cards = buildMetricCards(d.result, d.horizon).map((c) => {
    const ink = c.available ? TONE_INK[METRIC_TONE[c.tone]] : MUTED;
    const rows = c.rows ? `<ul class="card-rows">${c.rows.map((r) => `<li><span>${e(r.label)}</span><strong>${e(r.value)}</strong></li>`).join('')}</ul>` : '';
    return `<div class="metric"><div class="metric-head"><span class="metric-label">${e(c.label)}</span><span class="metric-chip" style="color:${ink};border-color:${ink}">${e(c.chip)}</span></div>
      <p class="metric-value" style="color:${ink}">${e(c.value)}</p><p>${e(c.interpretation)}</p>${rows}${c.note ? `<p class="metric-note">${e(c.note)}</p>` : ''}
      <p class="metric-note"><strong>Artinya.</strong> ${e(c.tooltip)}</p></div>`;
  }).join('');
  const m = d.result.months;
  const picks = [...new Set([0, 3, 6, 9, 12, 18, d.horizon].filter((n) => n <= d.horizon))].sort((a, b) => a - b);
  const rows = picks.map((n) => { const row = m[n]!; return [n === 0 ? 'Awal (sebelum jalan)' : `Bulan ${n}`, rupiah(row.p10), rupiah(row.p50), rupiah(row.p90)]; });
  return chapter('Hasil perkiraan', `Dihitung ${CASH_PATHS.toLocaleString('id-ID')} kali untuk ${d.horizon} bulan. Isian yang sama selalu memberi hasil yang sama. Angka utama adalah hasil yang biasanya terjadi.`,
    `<h3>Perkiraan uang tunai</h3>${cashRangeChart(m)}<p class="muted">Sekitar 80% kemungkinan berada di antara saat kurang laku dan saat laris tiap bulan; keduanya bukan batas terburuk atau terbaik. Angka “Biasanya” adalah nilai tengah tiap bulan, bukan perjalanan satu usaha.</p>
    ${table(['Waktu', 'Kalau kurang laku', 'Biasanya', 'Kalau laris'], rows)}
    <h3>Angka penting</h3><div class="metrics">${cards}</div>
    <p class="muted">Uang tunai diperiksa di akhir bulan. Balik modal dihitung dari total untung usaha (sebelum cicilan dan pajak), bukan dari uang modal atau pinjaman.</p>`);
}

function stressChapter(d: FinanceReportData): string {
  const { stress, horizon } = d;
  const scenarios = stress.scenarios.map((s) => {
    const rows = stressMetricRows(s, horizon);
    return `<div class="metric"><div class="metric-head"><span class="metric-label">${e(s.label)}</span></div><p>${e(s.reading)}</p>
      <ul class="card-rows">${rows.map(({ label, value }) => `<li><span>${e(label)}</span><strong>${e(value)}</strong></li>`).join('')}</ul></div>`;
  }).join('');
  const long = (month: number | null) => (month === null ? `belum dalam ${horizon} bulan` : `bulan ${month}`);
  const flat = stress.bars.every((b) => b.swing === 0);
  const tornado = flat
    ? '<p class="muted">Perubahan 20% pada satu isian tidak menggeser waktu balik modal, jadi tidak ada urutan pengaruh.</p>'
    : table(['Isian (urut dari paling berpengaruh)', '20% lebih buruk', '20% lebih baik'], stress.bars.map((b) => [b.label, long(b.worse), long(b.better)]));
  return chapter('Kalau keadaan memburuk', 'Hasil sekarang dibandingkan dengan hasil saat satu hal memburuk. Ditulis: sekarang → setelah memburuk. Memakai hasil yang biasanya terjadi.',
    `<div class="metrics">${scenarios}</div><h3>Apa yang paling berpengaruh?</h3><p class="muted">Bulan balik modal (biasanya) kalau tiap isian dibuat 20% lebih buruk atau lebih baik, satu per satu. Saat ini: ${e(long(stress.basePayback))}.</p>${tornado}`);
}

function narrativeChapter(d: FinanceReportData): string {
  const n = d.narrative;
  if (!n) return chapter('Penjelasan hasil', '', '<p class="notice">Penjelasan belum tersedia karena jumlah pembeli supaya tidak rugi tidak bisa dihitung dari isian ini.</p>');
  const label = n.source === 'ai'
    ? 'Penjelasan ditulis AI · semua angka berasal dari hasil simulasi, saran disusun otomatis.'
    : 'Penjelasan otomatis · disusun dari rumus tetap, bukan AI.';
  // Escape first, then turn the narrative's `**key phrase**` marks into bold emphasis.
  const m = (text: string) => e(text).replace(/\*\*(.+?)\*\*/g, '<strong class="key">$1</strong>');
  return chapter('Penjelasan hasil', '', `<p class="notice"><strong>${e(label)}</strong></p><h4>${m(n.narrative.headline)}</h4><p>${m(n.narrative.summary)}</p>
    <h4>Artinya untukmu</h4><p>${m(n.narrative.explanation)}</p>
    <h4>Perlu diwaspadai</h4><ul>${n.narrative.risks.map((r) => `<li>${m(r)}</li>`).join('')}</ul>
    <h4>Langkah selanjutnya</h4><ul>${n.narrative.nextSteps.map((s) => `<li>${m(s)}</li>`).join('')}</ul>`);
}

const EXTRA_STYLES = `
  html { background: #fff; color-scheme: light; }
  .key { font-weight: 700; }
  .metrics { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 8px 0; }
  .metric { break-inside: avoid; border: 1px solid ${RULE}; border-top: 3px solid ${BRAND}; border-radius: 4px; padding: 8px 10px; }
  .metric p { margin: 4px 0; font-size: 9pt; }
  .metric-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .metric-label { font-size: 8.5pt; text-transform: uppercase; letter-spacing: .04em; color: ${MUTED}; font-weight: 700; }
  .metric-chip { font-size: 8pt; font-weight: 700; border: 1px solid; border-radius: 999px; padding: 0 7px; white-space: nowrap; }
  .metric-value { font-size: 14pt !important; font-weight: 800; line-height: 1.2; }
  .metric-note { font-size: 8pt !important; color: ${MUTED}; }
  .card-rows { list-style: none; margin: 4px 0; padding: 0; font-size: 8.5pt; }
  .card-rows li { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; border-bottom: 1px solid ${RULE}; }
  .cash-range { display: block; margin: 6px 0; }
`;

export function financeReportHtml(d: FinanceReportData): string {
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Laporan keuangan Lokavest — ${e(d.plan.name)}</title>
<style>${STYLES}${EXTRA_STYLES}</style>
</head>
<body>
${cover(d)}
${identityChapter(d)}
${assumptionsChapter(d)}
${metricsChapter(d)}
${stressChapter(d)}
${narrativeChapter(d)}
<footer class="report-footer">
  <p><strong>Cara hitung.</strong> Lokavest menghitung ${e(CASH_PATHS.toLocaleString('id-ID'))} kemungkinan di browser (metode Monte Carlo). Isian yang sama memberi hasil yang sama. Belum memuat pajak, penurunan nilai peralatan, kenaikan harga umum, tren, musim, atau risiko hari tutup.</p>
  <p class="disclaimer">Hasil ini adalah estimasi dari isian yang kamu masukkan, bukan peluang yang diukur dari usaha nyata, jaminan untung, penilaian kredit, atau nasihat keuangan. Cek lagi isian dan kondisi lapangan sebelum mengeluarkan uang.</p>
</footer>
</body>
</html>`;
}

/** Writes the report into an already-opened window and opens the print dialog (Save as PDF). */
export function writeFinanceReport(target: Window, data: FinanceReportData): void {
  target.document.open();
  target.document.write(financeReportHtml(data));
  target.document.close();
  target.setTimeout(() => target.print(), 250);
}
