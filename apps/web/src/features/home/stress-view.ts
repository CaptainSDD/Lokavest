import { sensitivity, stressTests, type FinanceResult, type SensitivityBar } from '@framing/scoring';
import { toFinanceInput, type CashInput, type CashSettings, type CashScenario } from './cash-engine';
import { UNAVAILABLE } from './result-metrics';

export type StressSettings = Pick<CashSettings, 'months' | 'salesChange' | 'seed'> & CashScenario;

/** The metrics compared before and after a stress, all from the same engine result. */
export type StressMetrics = { breakEven: number | null; payback: number | null; cashOut: number; roi: number | null; profitMargin: number | null; marginOfSafety: number | null };
export type StressScenario = { id: string; label: string; before: StressMetrics; after: StressMetrics; reading: string; tone: 'good' | 'warn' | 'bad' };
export type StressView = { scenarios: StressScenario[]; bars: SensitivityBar[]; basePayback: number | null; horizon: number };

const pct = (value: number) => new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 }).format(value);
const monthText = (value: number | null, horizon: number) => value === null ? `belum dalam ${horizon} bulan` : `bulan ${value}`;

export function metricsOf(result: FinanceResult): StressMetrics {
  const threshold = result.breakEvenCustomersPerDay;
  return {
    breakEven: Number.isFinite(threshold) ? Math.ceil(threshold) : null,
    payback: result.payback.moderate,
    cashOut: result.cashOutProbability,
    roi: result.metrics.roi.p50,
    profitMargin: result.metrics.profitMargin.p50,
    marginOfSafety: result.metrics.marginOfSafety.p50,
  };
}

/** "12% → 40%" for a ratio metric, or "Tidak tersedia" when either side could not be computed. */
export function ratioChange(before: number | null, after: number | null): string {
  if (before === null || after === null) return UNAVAILABLE;
  return `${pct(before)} → ${pct(after)}${Math.abs(after - before) < 0.0005 ? ' (tetap)' : ''}`;
}

export function paybackChange(before: number | null, after: number | null, horizon: number): string {
  const text = `${monthText(before, horizon)} → ${monthText(after, horizon)}`;
  if (before !== null && after !== null) return `${text} (${after === before ? 'tetap' : `${after > before ? 'mundur' : 'lebih cepat'} ${Math.abs(after - before)} bulan`})`;
  return text;
}

export function stressMetricRows({ before, after }: StressScenario, horizon: number) {
  const transactions = (count: number | null) => count === null ? UNAVAILABLE : count.toLocaleString('id-ID') + ' pembeli/hari';
  return [
    { label: 'Pembeli minimal supaya tidak rugi', value: transactions(before.breakEven) + ' \u2192 ' + transactions(after.breakEven) },
    { label: 'Balik modal', value: paybackChange(before.payback, after.payback, horizon) },
    { label: 'Risiko uang habis', value: ratioChange(before.cashOut, after.cashOut) },
    { label: 'Untung dibanding biaya buka', value: ratioChange(before.roi, after.roi) },
    { label: 'Bagian untung dari penjualan', value: ratioChange(before.profitMargin, after.profitMargin) },
    { label: 'Batas aman penjualan turun', value: ratioChange(before.marginOfSafety, after.marginOfSafety) },
  ];
}

const toneOf = (cashOut: number): StressScenario['tone'] => cashOut < 0.1 ? 'good' : cashOut < 0.3 ? 'warn' : 'bad';

function cashClause(before: number, after: number): string {
  if (Math.abs(after - before) < 0.005) return `risiko uang habis hampir tidak berubah (${pct(after)})`;
  return `risiko uang habis ${after > before ? 'naik' : 'turun'} dari ${pct(before)} jadi ${pct(after)}`;
}

/** One plain-Indonesian line: the metric each stress hits hardest, then the cash-out chance. */
export function readStress(id: string, before: StressMetrics, after: StressMetrics, horizon: number): string {
  const cash = cashClause(before.cashOut, after.cashOut);
  if (id === 'sales-30') {
    const mos = after.marginOfSafety;
    const lead = mos === null ? 'batas aman penjualan tidak bisa dihitung' : mos < 0 ? `penjualan jadi ${pct(Math.abs(mos))} di bawah batas supaya tidak rugi` : `penjualan hanya boleh turun ${pct(mos)} lagi sebelum rugi`;
    return `Jika penjualan turun 30%, ${lead}, dan ${cash}.`;
  }
  if (id === 'fixed-20') {
    const pm = after.profitMargin;
    const lead = pm === null ? 'bagian untung tidak bisa dihitung' : pm < 0 ? 'usaha jadi merugi' : `bagian untung dari penjualan menyusut jadi ${pct(pm)}`;
    return `Jika biaya rutin naik 20%, ${lead}, dan ${cash}.`;
  }
  if (id === 'ramp-3') {
    const lead = after.payback === null ? `biaya sebelum buka belum kembali dalam ${horizon} bulan` : before.payback === null ? `balik modal tercapai di bulan ${after.payback}` : after.payback === before.payback ? 'waktu balik modal tidak bergeser' : `balik modal mundur dari bulan ${before.payback} ke bulan ${after.payback}`;
    return `Jika butuh 3 bulan lebih lama sampai ramai, ${lead}, dan ${cash}.`;
  }
  return `Setelah tekanan ini, ${cash}.`;
}

/**
 * Everything the stress panel shows. Stresses are applied on top of the user's
 * current sliders: the customer slider is folded into the customer range first,
 * so "sales −30%" means 30% below what is on screen, not a reset to the saved
 * plan. Same seed as the base case, so differences are the shock, not luck.
 */
export function buildStress(input: CashInput, settings: StressSettings, base: FinanceResult): StressView {
  const raw = toFinanceInput(input, { ...settings, salesChange: 0 }, base.runs);
  const factor = 1 + settings.salesChange / 100;
  const financeInput = { ...raw, customersLow: raw.customersLow * factor, customersHigh: raw.customersHigh * factor };
  const before = metricsOf(base);
  const horizon = settings.months;
  const scenarios = stressTests(financeInput).map((outcome): StressScenario => {
    const after = metricsOf(outcome.result);
    return { id: outcome.id, label: outcome.label, before, after, reading: readStress(outcome.id, before, after, horizon), tone: toneOf(after.cashOut) };
  });
  return { scenarios, bars: sensitivity(financeInput), basePayback: base.payback.moderate, horizon };
}
