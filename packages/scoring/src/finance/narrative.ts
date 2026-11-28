/**
 * Plain-language reading of a finished simulation.
 *
 * All claims and values come from the calculated summary.
 */

export interface FinanceSummary {
  categoryLabel: string;
  horizonMonths: number;
  hasLocationData: boolean;
  locationScore?: number;
  confidence?: number;
  initialInvestment: number;
  openingCash: number;
  monthlyInstallment: number;
  breakEvenCustomersPerDay: number;
  medianCustomersPerDay: number;
  paybackConservative: number | null;
  paybackModerate: number | null;
  paybackOptimistic: number | null;
  /** Whole percent, 0–100. */
  cashOutPct: number;
  /** Moderate (P50) ROI, Profit Margin and Margin of Safety as percent (25 = 25%). `null` = not computable. */
  roiPct: number | null;
  profitMarginPct: number | null;
  marginOfSafetyPct: number | null;
  endCashP10: number;
  endCashP50: number;
  endCashP90: number;
  stress: { label: string; paybackModerate: number | null; cashOutPct: number }[];
}

export interface FinanceNarrative {
  headline: string;
  summary: string;
  risks: string[];
  nextSteps: string[];
  generatedBy: 'ai' | 'template';
}

const id = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

/** "Rp45 juta" / "Rp1,2 miliar" / "Rp850 ribu". */
export function formatMoney(value: number): string {
  const sign = value < 0 ? '−' : '';
  const v = Math.abs(value);
  if (v >= 1_000_000_000) return `${sign}Rp${id.format(v / 1_000_000_000)} miliar`;
  if (v >= 1_000_000) return `${sign}Rp${id.format(v / 1_000_000)} juta`;
  if (v >= 1_000) return `${sign}Rp${id.format(v / 1_000)} ribu`;
  return `${sign}Rp${id.format(v)}`;
}

/** "12,5%" / "−3%" / "tidak tersedia". */
function pctText(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'tidak tersedia';
  return `${value < 0 ? '−' : ''}${id.format(Math.abs(value))}%`;
}

function paybackText(months: number | null, horizon: number): string {
  return months === null ? `tidak balik modal dalam ${horizon} bulan` : `balik modal di bulan ke-${months}`;
}

export function buildFinanceNarrative(s: FinanceSummary): FinanceNarrative {
  const reached = s.paybackModerate !== null;
  const risky = s.cashOutPct >= 30;
  const headline = !reached
    ? `Dalam skenario ini, ${s.categoryLabel.toLowerCase()} belum balik modal dalam ${s.horizonMonths} bulan`
    : risky
      ? `Balik modal mungkin tercapai, tetapi risiko kas habis ${s.cashOutPct}%`
      : `Skenario moderat: ${paybackText(s.paybackModerate, s.horizonMonths)}`;

  const summary = [
    `Investasi awal ${formatMoney(s.initialInvestment)}; kas awal setelah investasi ${formatMoney(s.openingCash)}.`,
    `Skenario moderat ${paybackText(s.paybackModerate, s.horizonMonths)}; skenario konservatif ${paybackText(s.paybackConservative, s.horizonMonths)}; skenario optimistis ${paybackText(s.paybackOptimistic, s.horizonMonths)}.`,
    `Peluang kas habis ${s.cashOutPct}% dalam ${s.horizonMonths} bulan.`,
    `Titik impas sekitar ${id.format(s.breakEvenCustomersPerDay)} pelanggan per hari, sedangkan perkiraan tengahmu ${id.format(s.medianCustomersPerDay)} pelanggan per hari.`,
    `Pada skenario moderat, ROI (laba operasi dibanding investasi) ${pctText(s.roiPct)}, Profit Margin (bagian omzet yang jadi laba operasi) ${pctText(s.profitMarginPct)}, dan Margin of Safety (seberapa jauh penjualan boleh turun sebelum impas) ${pctText(s.marginOfSafetyPct)}.`,
    s.hasLocationData && s.locationScore !== undefined
      ? `Skor lokasi ${Math.round(s.locationScore)} dengan keyakinan data ${Math.round(s.confidence ?? 0)}.`
      : 'Perkiraan ini tanpa data lokasi, jadi pelanggan sepenuhnya berasal dari isianmu.',
  ].join(' ');

  const risks: string[] = [];
  if (s.cashOutPct > 0) risks.push(`Kas bisa menjadi negatif di ${s.cashOutPct}% skenario. Siapkan cadangan kas atau kurangi pinjaman.`);
  if (s.breakEvenCustomersPerDay > s.medianCustomersPerDay) risks.push('Titik impas lebih tinggi daripada perkiraan pelangganmu, jadi usaha rugi pada hari biasa.');
  const worst = [...s.stress].sort((a, b) => b.cashOutPct - a.cashOutPct)[0];
  if (worst && worst.cashOutPct > s.cashOutPct) risks.push(`Pada uji tekanan "${worst.label}", peluang kas habis naik menjadi ${worst.cashOutPct}%.`);
  if (s.monthlyInstallment > 0) risks.push(`Angsuran ${formatMoney(s.monthlyInstallment)} per bulan menekan kas selama tenor.`);
  if (!s.hasLocationData) risks.push('Tanpa data lokasi, perkiraan pelanggan belum teruji terhadap kondisi sekitar.');
  if (risks.length === 0) risks.push('Tidak ada risiko besar yang terdeteksi, tetapi hasil tetap bergantung pada asumsi.');

  const nextSteps = [
    'Cek ulang angka sewa, harga jual, dan HPP dengan penawaran atau pengamatan nyata.',
    reached && !risky ? 'Bandingkan dengan satu lokasi lain sebelum memutuskan.' : 'Coba kurangi investasi awal atau naikkan modal sendiri, lalu simulasikan lagi.',
    'Survei langsung lokasi di jam ramai dan sepi untuk menguji perkiraan pelanggan.',
  ];
  return { headline, summary, risks, nextSteps, generatedBy: 'template' };
}

function sameLines(a: string[], b: string[]): boolean {
  return JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
}

/** A remote narrative can reorder advice, with every claim preserved verbatim. */
export function narrativeIsSafe(n: FinanceNarrative, s: FinanceSummary): boolean {
  const expected = buildFinanceNarrative(s);
  return n.headline === expected.headline && n.summary === expected.summary
    && Array.isArray(n.risks) && sameLines(n.risks, expected.risks)
    && Array.isArray(n.nextSteps) && sameLines(n.nextSteps, expected.nextSteps)
    && (n.generatedBy === 'ai' || n.generatedBy === 'template');
}
