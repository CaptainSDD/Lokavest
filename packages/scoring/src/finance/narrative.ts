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
  /** Plain-language reading of what the result means. The only text an AI model writes. */
  explanation: string;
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

/** Largest cash-out risk among the stress presets, only when it is worse than the base case. */
function worstStress(s: FinanceSummary) {
  const worst = [...s.stress].sort((a, b) => b.cashOutPct - a.cashOutPct)[0];
  return worst && worst.cashOutPct > s.cashOutPct ? worst : undefined;
}

/**
 * Buyers are people, so they are only ever shown whole. The minimum rounds up and the estimate rounds to the
 * nearest person, matching the result cards; "enough" compares those same two figures so words and numbers agree.
 */
export function customerCounts(s: FinanceSummary): { expected: number; needed: number; enough: boolean } {
  const expected = Math.round(s.medianCustomersPerDay);
  const needed = Math.ceil(s.breakEvenCustomersPerDay);
  return { expected, needed, enough: expected >= needed };
}

/**
 * Every number the explanation may mention, already formatted. An AI model never
 * writes a digit: it writes `{key}` and the server fills it from this map, so a wrong
 * number cannot be produced, only a wrong choice of which true number to mention.
 */
export function explanationFacts(s: FinanceSummary): Record<string, string> {
  const facts: Record<string, string> = {
    biaya_sebelum_buka: formatMoney(s.initialInvestment),
    uang_untuk_jalan: formatMoney(s.openingCash),
    balik_modal_biasa: paybackText(s.paybackModerate, s.horizonMonths),
    balik_modal_kurang_laku: paybackText(s.paybackConservative, s.horizonMonths),
    balik_modal_laris: paybackText(s.paybackOptimistic, s.horizonMonths),
    risiko_uang_habis: `${s.cashOutPct}%`,
    pembeli_minimal: `${id.format(customerCounts(s).needed)} orang per hari`,
    pembeli_perkiraan: `${id.format(customerCounts(s).expected)} orang per hari`,
    roi: pctText(s.roiPct),
    bagian_untung: pctText(s.profitMarginPct),
    batas_aman: pctText(s.marginOfSafetyPct),
    horizon: `${s.horizonMonths} bulan`,
  };
  if (s.monthlyInstallment > 0) facts.cicilan_per_bulan = formatMoney(s.monthlyInstallment);
  if (s.hasLocationData && s.locationScore !== undefined) facts.skor_lokasi = `${Math.round(s.locationScore)} dari 100`;
  const worst = worstStress(s);
  if (worst) {
    facts.uji_terberat = worst.label;
    facts.uji_terberat_risiko = `${worst.cashOutPct}%`;
  }
  return facts;
}

const EXPLANATION_MIN_CHARS = 40;
const EXPLANATION_MAX_CHARS = 900;
const EXPLANATION_MAX_SENTENCES = 6;
const NUMBER_TOKEN = /\d+(?:[.,]\d+)?/g;
// A claim of certainty. "belum pasti" / "tidak dijamin" are honest hedges, so they are removed first.
const PROMISE = /\b(?:pasti|dijamin|menjamin|bebas risiko|tanpa risiko|tak berisiko)\b/i;
const HEDGED = /\b(?:tidak|belum|bukan|tak)\s+(?:pasti|dijamin|menjamin)\b/gi;
const BOLD = /\*\*[^*\n]+?\*\*/g;
/** Finance and modelling words a first-time owner may not know. The explanation must use everyday words instead. */
const JARGON = /\b(?:titik impas|break[- ]?even|roi|margin|arus kas|asumsi|simulasi|uji tekanan|likuiditas|profitabilitas)\b/i;

/** Rules on the wording itself, independent of which numbers appear. */
function wordingProblem(text: string): boolean {
  return PROMISE.test(text.replace(HEDGED, ''))
    || JARGON.test(text)
    || /[<>#`[\]{}]/.test(text)
    || text.replace(BOLD, '').includes('*')
    || (text.match(/[.!?](?:\s|$)/g) ?? []).length > EXPLANATION_MAX_SENTENCES;
}

const lengthOk = (text: string) => text.length >= EXPLANATION_MIN_CHARS && text.length <= EXPLANATION_MAX_CHARS;

/**
 * Turns the model's text, written with `{key}` markers, into the final explanation.
 * Returns `null` when the text breaks any rule, so the caller keeps the template.
 */
export function fillExplanation(raw: string, facts: Record<string, string>): string | null {
  const text = raw.trim();
  if (/\d/.test(text)) return null; // the model may not write numbers
  const keys = [...text.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]!);
  if (keys.some((key) => !(key in facts))) return null;
  const outsideMarkers = text.replace(/\{[a-z_]+\}/g, '');
  if (/[{}_]/.test(outsideMarkers) || wordingProblem(outsideMarkers)) return null;
  const filled = text.replace(/\{([a-z_]+)\}/g, (_, key: string) => facts[key]!);
  return lengthOk(filled) ? filled : null;
}

/** Client-side check: no certainty claims, and every number is one the calculation produced. */
export function explanationIsSafe(text: string, s: FinanceSummary): boolean {
  if (typeof text !== 'string' || !lengthOk(text) || wordingProblem(text)) return false;
  const allowed = new Set(Object.values(explanationFacts(s)).flatMap((value) => value.match(NUMBER_TOKEN) ?? []));
  return (text.match(NUMBER_TOKEN) ?? []).every((token) => allowed.has(token));
}

/** The built-in explanation: one everyday sentence per question. Filled through the same markers. */
function templateExplanation(s: FinanceSummary): string {
  const facts = explanationFacts(s);
  const parts: string[] = [
    customerCounts(s).enough
      ? 'Pembelimu sudah cukup: perkiraannya **{pembeli_perkiraan}**, sedangkan supaya tidak rugi paling sedikit perlu **{pembeli_minimal}**.'
      : 'Pembelimu belum cukup: perkiraannya **{pembeli_perkiraan}**, padahal supaya tidak rugi paling sedikit perlu **{pembeli_minimal}**.',
    s.paybackModerate === null
      ? 'Biasanya usahamu **{balik_modal_biasa}**, artinya uang untuk buka usaha belum kembali semua.'
      : 'Biasanya usahamu **{balik_modal_biasa}**, artinya uang untuk buka usaha sudah kembali.',
    s.cashOutPct >= 30
      ? '**Risiko uang habis {risiko_uang_habis}** dan itu tinggi, jadi siapkan uang cadangan atau kurangi biaya buka.'
      : s.cashOutPct >= 10
        ? 'Risiko uang habis **{risiko_uang_habis}**, masuk tingkat sedang, jadi sebaiknya siapkan uang cadangan.'
        : s.cashOutPct > 0
          ? 'Risiko uang habis **{risiko_uang_habis}**, kecil tetapi tetap ada.'
          : 'Dalam hitungan ini uangmu tidak sampai habis selama {horizon}.',
  ];
  if ('uji_terberat' in facts) parts.push('Yang paling perlu diwaspadai: {uji_terberat}, karena risiko uang habis bisa naik jadi **{uji_terberat_risiko}**.');
  return parts.join(' ').replace(/\{([a-z_]+)\}/g, (_, key: string) => facts[key] ?? '');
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
    `Supaya tidak rugi, usaha perlu paling sedikit **${id.format(customerCounts(s).needed)} pembeli per hari**, sedangkan perkiraanmu ${id.format(customerCounts(s).expected)} pembeli per hari.`,
    `Biasanya, untung dibanding biaya sebelum buka ${pctText(s.roiPct)}, bagian untung dari penjualan ${pctText(s.profitMarginPct)}, dan batas aman penjualan turun sebelum rugi ${pctText(s.marginOfSafetyPct)}.`,
    s.hasLocationData && s.locationScore !== undefined
      ? `Skor lokasi ${Math.round(s.locationScore)} dari 100, dengan nilai kelengkapan data ${Math.round(s.confidence ?? 0)}.`
      : 'Perkiraan ini belum memakai data lokasi, jadi jumlah pembeli sepenuhnya berasal dari isianmu.',
  ].join(' ');

  const risks: string[] = [];
  if (s.cashOutPct > 0) risks.push(`**Risiko uang habis ${s.cashOutPct}%.** Siapkan uang cadangan.`);
  if (!customerCounts(s).enough) risks.push('**Pembelimu belum cukup.** Di hari biasa usaha masih rugi.');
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
  return { headline, summary, explanation: templateExplanation(s), risks, nextSteps, generatedBy: 'template' };
}

/**
 * A remote narrative may only replace the explanation. Headline, summary and advice
 * must match the calculation exactly, in the same order.
 */
export function narrativeIsSafe(n: FinanceNarrative, s: FinanceSummary): boolean {
  const expected = buildFinanceNarrative(s);
  const sameList = (a: unknown, b: string[]) => Array.isArray(a) && JSON.stringify(a) === JSON.stringify(b);
  if (n.headline !== expected.headline || n.summary !== expected.summary) return false;
  if (!sameList(n.risks, expected.risks) || !sameList(n.nextSteps, expected.nextSteps)) return false;
  if (n.generatedBy === 'template') return n.explanation === expected.explanation;
  return n.generatedBy === 'ai' && explanationIsSafe(n.explanation, s);
}
