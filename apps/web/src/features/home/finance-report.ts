import { buildFinanceNarrative, type FinanceNarrative } from '@framing/scoring';
import { BRAND, MUTED, RULE, TONE_INK, cashRangeChart, escapeHtml } from '../../lib/report-charts';
import { formatCoordinate } from '../../lib/format';
import { STYLES } from '../../lib/report-export';
import type { Tone } from '../../lib/band-color';
import { CASH_PATHS, type CashInput, type CashResult } from './cash-engine';
import { costKeys, type CostKey } from './costs';
import { fundingSummary } from './funding';
import { buildFinanceSummary } from './narrative-summary';
import type { Plan } from './plans';
import { UNAVAILABLE, buildMetricCards, type MetricTone } from './result-metrics';
import { buildStress, paybackChange, ratioChange, type StressSettings, type StressView } from './stress-view';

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
  now?: Date;
}): FinanceReportData {
  const { plan, input, settings, result } = args;
  const stress = buildStress(input, settings, result.finance);
  const horizon = settings.months;
  let narrative: ReportNarrative = null;
  if (args.shown) narrative = { narrative: args.shown, source: args.shown.generatedBy };
  else {
    const summary = buildFinanceSummary({ category: plan.category, signal: plan.signal, sales: input.sales, salesChange: settings.salesChange, result, horizon, stress });
    if (summary) narrative = { narrative: buildFinanceNarrative(summary), source: 'template' };
  }
  return { plan, input, settings, result, horizon, stress, narrative, generatedAt: args.now ?? new Date() };
}

const rupiah = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const signed = (value: number) => (value > 0 ? `+${value}%` : `${value}%`);
const e = escapeHtml;

const COST_LABELS: Record<CostKey, string> = {
  equipment: 'Peralatan (investasi awal)',
  renovation: 'Renovasi dan persiapan (investasi awal)',
  deposit: 'Deposit sewa (investasi awal)',
  hpp: 'HPP per transaksi',
  rent: 'Sewa per bulan',
  wages: 'Gaji per bulan',
  utilities: 'Listrik dan air per bulan',
  internet: 'Internet per bulan',
  other: 'Biaya tetap lainnya per bulan',
};
const SALES_SOURCE = { manual: 'Diisi pengguna', example: 'Contoh (bukan data pasar)', lokasi: 'Dari analisis lokasi' } as const;
const COST_SOURCE = { manual: 'Diisi pengguna', example: 'Contoh (bukan harga pasar)' } as const;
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
    rows.push(['Keyakinan data', `${Math.round(s.confidence)}%`]);
  } else {
    rows.push(['Skor lokasi', UNAVAILABLE], ['Keyakinan data', UNAVAILABLE]);
  }
  return chapter('Usaha dan lokasi', 'Identitas rencana dan hasil analisis lokasi yang dipakai sebagai dasar perkiraan pelanggan.', facts(rows) + (s ? `<p>${e(s.headline)}</p>` : '<p class="muted">Rencana ini belum memiliki ringkasan analisis lokasi tersimpan.</p>'));
}

function assumptionsChapter(d: FinanceReportData): string {
  const { sales, costs, funding } = d.input;
  const { settings, result } = d;
  const fund = fundingSummary(funding, result.investment);
  const salesRows: string[][] = [
    ['Harga jual rata-rata', rupiah(sales.price), SALES_SOURCE[sales.source]],
    ['Pelanggan per hari (sepi–ramai)', `${sales.customersLow.toLocaleString('id-ID')}–${sales.customersHigh.toLocaleString('id-ID')}`, SALES_SOURCE[sales.source]],
    ['Hari buka per bulan', String(sales.days), SALES_SOURCE[sales.source]],
    ['Ramp-up sampai penjualan normal', sales.rampMonths ? `${sales.rampMonths} bulan` : 'Tidak ada', sales.rampMonths ? 'Dari analisis lokasi' : 'Tidak diterapkan'],
  ];
  const costRows = costKeys.map((key) => [COST_LABELS[key], rupiah(costs[key]), COST_SOURCE[costs.source]]);
  const fundRows: string[][] = [
    ['Modal sendiri', rupiah(funding.ownCapital), 'Diisi pengguna'],
    ['Pinjaman', funding.usesLoan ? rupiah(funding.principal) : 'Tidak ada', 'Diisi pengguna'],
  ];
  if (funding.usesLoan) fundRows.push(['Bunga / tenor', `${funding.annualRate.toLocaleString('id-ID')}% per tahun / ${funding.months} bulan`, 'Diisi pengguna'], ['Cicilan per bulan', rupiah(fund.installment), 'Dihitung']);
  fundRows.push(['Kas awal setelah investasi', rupiah(result.startingCash), 'Dihitung']);
  const changed = settings.salesChange !== 0 || (settings.priceChange ?? 0) !== 0 || (settings.fixedChange ?? 0) !== 0;
  const scenario = changed
    ? `<p class="notice">Skenario uji yang aktif saat laporan dibuat: pelanggan ${e(signed(settings.salesChange))}, harga jual ${e(signed(settings.priceChange ?? 0))}, biaya tetap ${e(signed(settings.fixedChange ?? 0))}. Semua hasil di laporan ini sudah memakai skenario tersebut.</p>`
    : '<p class="muted">Skenario dasar: tidak ada perubahan pelanggan, harga, atau biaya tetap dari asumsi tersimpan.</p>';
  const example = sales.source === 'example' || costs.source === 'example'
    ? '<p class="notice">Sebagian asumsi berawal dari contoh, termasuk jika sudah diubah. Hasil belum didukung pengukuran permintaan lokasi atau harga pasar.</p>' : '';
  return chapter('Asumsi dan sumbernya', 'Setiap angka berasal dari isian pengguna, contoh, atau analisis lokasi, sesuai kolom sumber.',
    `${scenario}${example}<h3>Penjualan</h3>${table(['Asumsi', 'Nilai', 'Sumber'], salesRows, 1)}<h3>Biaya</h3>${table(['Biaya', 'Nilai', 'Sumber'], costRows, 1)}<h3>Modal dan pinjaman</h3>${table(['Pendanaan', 'Nilai', 'Sumber'], fundRows, 1)}`);
}

function metricsChapter(d: FinanceReportData): string {
  const cards = buildMetricCards(d.result, d.horizon).map((c) => {
    const ink = c.available ? TONE_INK[METRIC_TONE[c.tone]] : MUTED;
    const rows = c.rows ? `<ul class="card-rows">${c.rows.map((r) => `<li><span>${e(r.label)}</span><strong>${e(r.value)}</strong></li>`).join('')}</ul>` : '';
    return `<div class="metric"><div class="metric-head"><span class="metric-label">${e(c.label)}</span><span class="metric-chip" style="color:${ink};border-color:${ink}">${e(c.chip)}</span></div>
      <p class="metric-value" style="color:${ink}">${e(c.value)}</p><p>${e(c.interpretation)}</p>${rows}${c.note ? `<p class="metric-note">${e(c.note)}</p>` : ''}
      <p class="metric-note"><strong>Definisi.</strong> ${e(c.tooltip)}</p></div>`;
  }).join('');
  const m = d.result.months;
  const picks = [...new Set([0, 3, 6, 9, 12, 18, d.horizon].filter((n) => n <= d.horizon))].sort((a, b) => a - b);
  const rows = picks.map((n) => { const row = m[n]!; return [n === 0 ? 'B0 (kas awal)' : `Bulan ${n}`, rupiah(row.p10), rupiah(row.p50), rupiah(row.p90)]; });
  return chapter('Hasil simulasi', `Monte Carlo ${CASH_PATHS.toLocaleString('id-ID')} jalur selama ${d.horizon} bulan dengan benih tetap. Nilai utama memakai skenario moderat (P50).`,
    `<h3>Rentang saldo kas</h3>${cashRangeChart(m)}<p class="muted">P10 dan P90 mencakup sekitar 80% hasil tiap bulan; P50 adalah median, bukan satu jalur usaha. B0 = kas setelah investasi awal.</p>
    ${table(['Waktu', 'Konservatif (P10)', 'Moderat (P50)', 'Optimistis (P90)'], rows)}
    <h3>Indikator utama</h3><div class="metrics">${cards}</div>
    <p class="muted">Kas diperiksa pada akhir bulan. Balik modal diukur dari akumulasi arus operasi (sebelum cicilan dan pajak), bukan dari dana modal atau pinjaman.</p>`);
}

function stressChapter(d: FinanceReportData): string {
  const { stress, horizon } = d;
  const scenarios = stress.scenarios.map((s) => {
    const rows = [
      ['Balik modal', paybackChange(s.before.payback, s.after.payback, horizon)],
      ['Peluang kas habis', ratioChange(s.before.cashOut, s.after.cashOut)],
      ['ROI', ratioChange(s.before.roi, s.after.roi)],
      ['Profit Margin', ratioChange(s.before.profitMargin, s.after.profitMargin)],
      ['Margin of Safety', ratioChange(s.before.marginOfSafety, s.after.marginOfSafety)],
    ];
    return `<div class="metric"><div class="metric-head"><span class="metric-label">${e(s.label)}</span></div><p>${e(s.reading)}</p>
      <ul class="card-rows">${rows.map(([k, v]) => `<li><span>${e(k!)}</span><strong>${e(v!)}</strong></li>`).join('')}</ul></div>`;
  }).join('');
  const long = (month: number | null) => (month === null ? `belum dalam ${horizon} bulan` : `bulan ${month}`);
  const flat = stress.bars.every((b) => b.swing === 0);
  const tornado = flat
    ? '<p class="muted">Perubahan 20% pada satu asumsi tidak menggeser waktu balik modal, jadi tidak ada urutan pengaruh.</p>'
    : table(['Asumsi (urut dari paling berpengaruh)', '20% lebih buruk', '20% lebih baik'], stress.bars.map((b) => [b.label, long(b.worse), long(b.better)]));
  return chapter('Uji tekanan dan sensitivitas', 'Hasil sekarang dibandingkan dengan hasil setelah satu tekanan, dengan benih simulasi yang sama. Format: sekarang → setelah tekanan. ROI, Profit Margin, dan Margin of Safety memakai skenario moderat (P50).',
    `<div class="metrics">${scenarios}</div><h3>Asumsi mana yang paling berpengaruh?</h3><p class="muted">Bulan balik modal (perhitungan jalur tengah tanpa acak, jadi bisa sedikit berbeda dari kartu Balik modal) jika tiap asumsi dibuat 20% lebih buruk atau lebih baik. Saat ini: ${e(long(stress.basePayback))}.</p>${tornado}`);
}

function narrativeChapter(d: FinanceReportData): string {
  const n = d.narrative;
  if (!n) return chapter('Penjelasan hasil', '', '<p class="notice">Penjelasan belum tersedia karena titik impas tidak bisa dihitung dari asumsi ini.</p>');
  const label = n.source === 'ai'
    ? 'Penjelasan AI · semua angkanya sudah dicocokkan dengan hasil simulasi di atas.'
    : 'Penjelasan otomatis (template) · disusun dari rumus tetap, bukan AI.';
  return chapter('Penjelasan hasil', '', `<p class="notice"><strong>${e(label)}</strong></p><h4>${e(n.narrative.headline)}</h4><p>${e(n.narrative.summary)}</p>
    <h4>Risiko yang perlu diperhatikan</h4><ul>${n.narrative.risks.map((r) => `<li>${e(r)}</li>`).join('')}</ul>
    <h4>Langkah berikutnya</h4><ul>${n.narrative.nextSteps.map((s) => `<li>${e(s)}</li>`).join('')}</ul>`);
}

const EXTRA_STYLES = `
  html { background: #fff; color-scheme: light; }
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
  <p><strong>Metodologi.</strong> Monte Carlo di browser dengan mesin perhitungan Lokavest, ${e(CASH_PATHS.toLocaleString('id-ID'))} jalur dan benih tetap, jadi input yang sama memberi hasil yang sama. Belum memuat pajak, penyusutan, inflasi, tren, musim, atau risiko hari tutup.</p>
  <p class="disclaimer">Hasil ini adalah estimasi berdasarkan asumsi yang kamu masukkan, bukan probabilitas empiris, jaminan keuntungan, penilaian kredit, atau nasihat keuangan. Cek ulang asumsi dan kondisi lapangan sebelum berinvestasi.</p>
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
