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
 * `**…**` marks the key phrase of a sentence; the web panel and PDF report underline it.
 * Marks are part of the verbatim text, so `narrativeIsSafe` checks them like any other character.
 */
export function buildFinanceNarrative(s: FinanceSummary): FinanceNarrative {
  const reached = s.paybackModerate !== null;
  const risky = s.cashOutPct >= 30;
  const headline = !reached
    ? `Dengan asumsi ini, ${s.categoryLabel.toLowerCase()} belum balik modal dalam ${s.horizonMonths} bulan`
    : risky
      ? `Modal bisa kembali, tetapi peluang kas habis ${s.cashOutPct}%`
      : `Perkiraan tengah: ${paybackText(s.paybackModerate, s.horizonMonths)}`;

  const summary = [
    `Investasi awal ${formatMoney(s.initialInvestment)}, sehingga **kas yang tersisa untuk menjalankan usaha ${formatMoney(s.openingCash)}**.`,
    `Pada perkiraan tengah (moderat), usaha **${paybackText(s.paybackModerate, s.horizonMonths)}**.`
      + (s.paybackConservative === s.paybackModerate && s.paybackOptimistic === s.paybackModerate
        ? ' Hasilnya sama saat sepi (konservatif) maupun ramai (optimistis).'
        : ` Saat sepi (konservatif) usaha ${paybackText(s.paybackConservative, s.horizonMonths)}, dan saat ramai (optimistis) ${paybackText(s.paybackOptimistic, s.horizonMonths)}.`),
    `**Peluang kas habis ${s.cashOutPct}%** dalam ${s.horizonMonths} bulan.`,
    `Agar tidak rugi, usaha perlu sekitar **${id.format(s.breakEvenCustomersPerDay)} pelanggan per hari**, sedangkan perkiraan tengahmu ${id.format(s.medianCustomersPerDay)} pelanggan per hari.`,
    `Pada perkiraan tengah, ROI ${pctText(s.roiPct)} (laba operasi dibanding investasi), Profit Margin ${pctText(s.profitMarginPct)} (bagian omzet yang menjadi laba operasi), dan Margin of Safety ${pctText(s.marginOfSafetyPct)} (seberapa jauh penjualan boleh turun sebelum rugi).`,
    s.hasLocationData && s.locationScore !== undefined
      ? `Skor lokasi ${Math.round(s.locationScore)} dengan keyakinan data ${Math.round(s.confidence ?? 0)}.`
      : 'Perkiraan ini belum memakai data lokasi, jadi jumlah pelanggan sepenuhnya berasal dari isianmu.',
  ].join(' ');

  const risks: string[] = [];
  if (s.cashOutPct > 0) risks.push(`Kas bisa minus di **${s.cashOutPct}% skenario**. Siapkan dana cadangan atau kurangi pinjaman.`);
  if (s.breakEvenCustomersPerDay > s.medianCustomersPerDay) risks.push('**Titik impas lebih tinggi dari perkiraan pelangganmu**, sehingga pada hari biasa usaha masih merugi.');
  const worst = [...s.stress].sort((a, b) => b.cashOutPct - a.cashOutPct)[0];
  if (worst && worst.cashOutPct > s.cashOutPct) risks.push(`Pada uji tekanan "${worst.label}", **peluang kas habis naik menjadi ${worst.cashOutPct}%**.`);
  if (s.monthlyInstallment > 0) risks.push(`Cicilan **${formatMoney(s.monthlyInstallment)} per bulan** mengurangi kas selama masa pinjaman.`);
  if (!s.hasLocationData) risks.push('Tanpa data lokasi, **perkiraan pelanggan belum teruji** dengan kondisi sekitar.');
  if (risks.length === 0) risks.push('Tidak ada risiko besar yang terdeteksi, tetapi hasil tetap bergantung pada asumsi yang kamu isi.');

  const nextSteps = [
    '**Cek ulang sewa, harga jual, dan HPP** dengan penawaran atau pengamatan langsung.',
    reached && !risky ? '**Bandingkan dengan satu lokasi lain** sebelum memutuskan.' : '**Kurangi investasi awal atau tambah modal sendiri**, lalu simulasikan lagi.',
    '**Survei lokasi pada jam ramai dan sepi** untuk menguji perkiraan pelanggan.',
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
