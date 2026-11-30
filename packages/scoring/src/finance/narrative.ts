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
  return months === null ? `belum balik modal dalam ${horizon} bulan` : `balik modal pada bulan ke-${months}`;
}

/**
 * `**…**` marks the key phrase of a sentence; the web panel and PDF report print it in bold.
 * Marks are part of the verbatim text, so `narrativeIsSafe` checks them like any other character.
 */
export function buildFinanceNarrative(s: FinanceSummary): FinanceNarrative {
  const reached = s.paybackModerate !== null;
  const risky = s.cashOutPct >= 30;
  const headline = !reached
    ? `Dengan isian ini, ${s.categoryLabel.toLowerCase()} belum balik modal dalam ${s.horizonMonths} bulan`
    : risky
      ? `Modal bisa kembali, tetapi risiko uang habis ${s.cashOutPct}%`
      : `Biasanya ${paybackText(s.paybackModerate, s.horizonMonths)}`;

  const summary = [
    `Biaya sebelum buka ${formatMoney(s.initialInvestment)}, sehingga **uang yang tersisa untuk menjalankan usaha ${formatMoney(s.openingCash)}**.`,
    `Biasanya, usaha **${paybackText(s.paybackModerate, s.horizonMonths)}**.`
      + (s.paybackConservative === s.paybackModerate && s.paybackOptimistic === s.paybackModerate
        ? ' Kalau kurang laku atau laris pun sama.'
        : ` Kalau kurang laku, usaha ${paybackText(s.paybackConservative, s.horizonMonths)}, dan kalau laris ${paybackText(s.paybackOptimistic, s.horizonMonths)}.`),
    `**Risiko uang habis ${s.cashOutPct}%** dalam ${s.horizonMonths} bulan.`,
    `Supaya tidak rugi, usaha perlu sekitar **${id.format(s.breakEvenCustomersPerDay)} pembeli per hari**, sedangkan perkiraanmu ${id.format(s.medianCustomersPerDay)} pembeli per hari.`,
    `Biasanya, untung dibanding biaya sebelum buka ${pctText(s.roiPct)}, bagian untung dari penjualan ${pctText(s.profitMarginPct)}, dan batas aman penjualan turun sebelum rugi ${pctText(s.marginOfSafetyPct)}.`,
    s.hasLocationData && s.locationScore !== undefined
      ? `Skor lokasi ${Math.round(s.locationScore)} dari 100, dengan nilai kelengkapan data ${Math.round(s.confidence ?? 0)}.`
      : 'Perkiraan ini belum memakai data lokasi, jadi jumlah pembeli sepenuhnya berasal dari isianmu.',
  ].join(' ');

  const risks: string[] = [];
  if (s.cashOutPct > 0) risks.push(`**Risiko uang habis ${s.cashOutPct}%.** Siapkan uang cadangan.`);
  if (s.breakEvenCustomersPerDay > s.medianCustomersPerDay) risks.push('**Pembelimu belum cukup.** Di hari biasa usaha masih rugi.');
  const worst = [...s.stress].sort((a, b) => b.cashOutPct - a.cashOutPct)[0];
  if (worst && worst.cashOutPct > s.cashOutPct) risks.push(`${worst.label}: **risiko uang habis jadi ${worst.cashOutPct}%**.`);
  if (s.monthlyInstallment > 0) risks.push(`Cicilan **${formatMoney(s.monthlyInstallment)} per bulan** mengurangi uangmu selama pinjaman.`);
  if (!s.hasLocationData) risks.push('**Jumlah pembeli belum dicek** dengan data lokasi.');
  if (risks.length === 0) risks.push('Tidak ada risiko besar. Hasil tetap tergantung isianmu.');

  const nextSteps = [
    '**Cek harga sewa, harga jual, dan harga bahan** langsung di lapangan.',
    reached && !risky ? '**Bandingkan dengan lokasi lain** sebelum memutuskan.' : '**Kurangi biaya buka atau tambah uang**, lalu hitung lagi.',
    '**Datangi lokasi saat ramai dan sepi**, lalu hitung calon pembelinya.',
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
