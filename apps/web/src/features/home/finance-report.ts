import type { FinanceInput, FinanceNarrative, FinanceSummary } from '@framing/scoring';
import { escapeHtml } from '../../lib/report-charts';
import { PREPARING_HTML } from '../../lib/report-export';
import { categoryLabel, rupiah, sumItems } from './finance-plan';
import { chartGeometry, paybackText, type Analysis } from './finance-view';
import type { Plan } from './plans';

const INK = '#14213d';
const MUTED = '#64748b';
const BRAND = '#0f766e';

function chartSvg(a: Analysis): string {
  const g = chartGeometry(a.result.months, a.result.openingCash, 640, 300);
  const grid = g.ticks.map((t) => `<line x1="${g.plot.left}" x2="${g.plot.right}" y1="${t.y.toFixed(1)}" y2="${t.y.toFixed(1)}" stroke="#e2e8f0"/><text x="${g.plot.left - 6}" y="${(t.y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${MUTED}">${escapeHtml(t.label)}</text>`).join('');
  const xs = g.xTicks.map((t) => `<text x="${t.x.toFixed(1)}" y="${g.plot.bottom + 16}" text-anchor="middle" font-size="11" fill="${MUTED}">${escapeHtml(t.label)}</text>`).join('');
  return `<svg viewBox="0 0 640 300" width="100%" role="img" aria-label="Saldo kas per bulan: skenario konservatif, moderat, dan optimistis">${grid}
    <line x1="${g.plot.left}" x2="${g.plot.right}" y1="${g.zeroY.toFixed(1)}" y2="${g.zeroY.toFixed(1)}" stroke="${INK}" stroke-dasharray="4 3"/>
    <path d="${g.band}" fill="${BRAND}" fill-opacity=".18"/><path d="${g.median}" fill="none" stroke="${BRAND}" stroke-width="2.5"/>${xs}</svg>`;
}

/** The finished-simulation report: assumptions, chart, metrics, stress tests, explanation. Opens as a print page. */
export function financeReportHtml(plan: Plan, input: FinanceInput, a: Analysis, summary: FinanceSummary, narrative: FinanceNarrative): string {
  const r = a.result;
  const h = r.horizonMonths;
  const li = (items: string[]) => `<ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`;
  const costRows = [...(plan.costs?.investment ?? []).map((i) => ['Investasi awal', i] as const), ...(plan.costs?.fixed ?? []).map((i) => ['Biaya tetap/bulan', i] as const)]
    .map(([group, i]) => `<tr><td>${group}</td><td>${escapeHtml(i.label)}</td><td class="n">${escapeHtml(rupiah(i.amount))}</td><td>${i.source === 'manual' ? 'diubah pengguna' : i.source === 'literatur' ? `literatur${i.reference ? `: ${escapeHtml(i.reference)}` : ''}` : 'contoh'}</td></tr>`).join('');
  const stressRows = a.stress.map((s) => `<tr><td>${escapeHtml(s.label)}</td><td>${escapeHtml(paybackText(s.result.payback.moderate, h))}</td><td class="n">${Math.round(s.result.cashOutProbability * 100)}%</td></tr>`).join('');
  const barRows = a.bars.map((b) => `<tr><td>${escapeHtml(b.label)}</td><td>${escapeHtml(paybackText(b.worse, h))}</td><td>${escapeHtml(paybackText(b.better, h))}</td></tr>`).join('');
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Ringkasan finansial — ${escapeHtml(plan.name)}</title>
<style>
@page{size:A4;margin:16mm}body{font:11pt/1.5 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:${INK};margin:0}
h1{font-size:20pt;margin:0 0 2pt}h2{font-size:13pt;margin:18pt 0 6pt;color:${BRAND};break-after:avoid}.meta{color:${MUTED};margin:0 0 12pt}
table{width:100%;border-collapse:collapse;font-size:10pt;break-inside:avoid}th,td{text-align:left;padding:4pt 6pt;border-bottom:1px solid #e2e8f0;vertical-align:top}td.n{text-align:right;font-variant-numeric:tabular-nums}
.kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:8pt}.kpi div{border:1px solid #e2e8f0;border-radius:6pt;padding:8pt}.kpi b{display:block;font-size:14pt}
.note{background:#fef9c3;border-radius:6pt;padding:8pt;font-size:10pt}.legend{font-size:9pt;color:${MUTED}}ul{margin:4pt 0 0 16pt;padding:0}footer{margin-top:18pt;font-size:9pt;color:${MUTED}}
</style></head><body>
<h1>${escapeHtml(plan.name)}</h1>
<p class="meta">${escapeHtml(plan.businessType ? categoryLabel(plan.businessType) : plan.category)} · ${escapeHtml(plan.location || 'lokasi belum diisi')} · dibuat ${escapeHtml(new Date().toLocaleDateString('id-ID', { dateStyle: 'long' }))}</p>
${plan.signal ? '' : '<p class="note"><strong>Tanpa data lokasi.</strong> Perkiraan pelanggan berasal dari isian pengguna, bukan dari analisis fasilitas sekitar.</p>'}
<h2>${escapeHtml(narrative.headline)}</h2><p>${escapeHtml(narrative.summary)}</p>
<div class="kpi"><div><span>Balik modal (moderat)</span><b>${escapeHtml(paybackText(r.payback.moderate, h))}</b></div><div><span>Peluang kas habis</span><b>${Math.round(r.cashOutProbability * 100)}%</b></div><div><span>Titik impas</span><b>${summary.breakEvenCustomersPerDay.toLocaleString('id-ID')} pelanggan/hari</b></div></div>
<h2>Proyeksi kas ${h} bulan</h2>${chartSvg(a)}
<p class="legend">Garis tebal = skenario moderat (P50). Area = rentang konservatif (P10) sampai optimistis (P90). Garis putus-putus = kas nol. Berdasarkan ${r.runs.toLocaleString('id-ID')} skenario acak.</p>
<table><thead><tr><th>Skenario</th><th>Balik modal</th></tr></thead><tbody>
<tr><td>Konservatif (P10)</td><td>${escapeHtml(paybackText(r.payback.conservative, h))}</td></tr><tr><td>Moderat (P50)</td><td>${escapeHtml(paybackText(r.payback.moderate, h))}</td></tr><tr><td>Optimistis (P90)</td><td>${escapeHtml(paybackText(r.payback.optimistic, h))}</td></tr></tbody></table>
<h2>Uji tekanan</h2><table><thead><tr><th>Kondisi</th><th>Balik modal (moderat)</th><th>Peluang kas habis</th></tr></thead><tbody>${stressRows}</tbody></table>
<h2>Variabel paling berpengaruh</h2><table><thead><tr><th>Variabel (±20%)</th><th>Jika lebih buruk</th><th>Jika lebih baik</th></tr></thead><tbody>${barRows}</tbody></table>
<h2>Risiko dan langkah berikutnya</h2>${li(narrative.risks)}${li(narrative.nextSteps)}
<h2>Asumsi dan sumbernya</h2>
<table><thead><tr><th>Kelompok</th><th>Item</th><th>Nilai</th><th>Sumber</th></tr></thead><tbody>${costRows}
<tr><td>Penjualan</td><td>Pelanggan per hari</td><td class="n">${input.customersLow.toLocaleString('id-ID')}–${input.customersHigh.toLocaleString('id-ID')}</td><td>${plan.sales?.source === 'lokasi' ? 'analisis lokasi (asumsi simulasi)' : plan.sales?.source === 'example' ? 'contoh' : 'diisi pengguna'}</td></tr>
<tr><td>Penjualan</td><td>Harga rata-rata, hari buka</td><td class="n">${escapeHtml(rupiah(input.price))}; ${input.daysPerMonth} hari</td><td>${plan.sales?.source === 'manual' ? 'diisi pengguna' : 'template/contoh'}</td></tr>
<tr><td>Biaya</td><td>HPP</td><td class="n">${Math.round(input.cogsRate * 100)}% omzet</td><td>${plan.costs && Math.abs(plan.costs.cogsRate - plan.costs.defaultCogsRate) > 1e-9 ? 'diubah pengguna' : 'contoh'}</td></tr>
<tr><td>Modal</td><td>Modal sendiri / pinjaman</td><td class="n">${escapeHtml(rupiah(input.equity))} / ${escapeHtml(rupiah(input.loanPrincipal))}</td><td>diisi pengguna</td></tr>
<tr><td>Total</td><td>Investasi awal; biaya tetap</td><td class="n">${escapeHtml(rupiah(plan.costs ? sumItems(plan.costs.investment) : input.initialInvestment))}; ${escapeHtml(rupiah(input.fixedMonthly))}/bln</td><td></td></tr></tbody></table>
<footer>Hasil bersifat estimatif berdasarkan asumsi di atas dan tidak menjamin keberhasilan usaha. Dokumen ini tidak menggantikan survei lapangan, konsultasi profesional, atau perizinan. Penjelasan ${narrative.generatedBy === 'ai' ? 'disusun model bahasa dari angka hasil hitung' : 'disusun dari template'}; semua angka berasal dari mesin simulasi.</footer>
</body></html>`;
}

/** Opens the print dialog synchronously inside the click, so the pop-up is not blocked. */
export function printFinanceReport(html: string): boolean {
  const target = window.open('', '_blank');
  if (target === null) return false;
  target.opener = null;
  target.document.write(PREPARING_HTML);
  target.document.open();
  target.document.write(html);
  target.document.close();
  target.setTimeout(() => target.print(), 250);
  return true;
}
