import { sensitivity, stressTests, type FinanceResult, type SensitivityBar } from '@framing/scoring';
import { toFinanceInput, type CashInput, type CashSettings, type CashScenario } from './cash-engine';
import { UNAVAILABLE } from './result-metrics';

export type StressSettings = Pick<CashSettings, 'months' | 'salesChange' | 'seed'> & CashScenario;

/** The metrics compared before and after a stress, all from the same engine result. */
export type StressMetrics = { breakEven: number | null; payback: number | null; cashOut: number; roi: number | null; profitMargin: number | null; marginOfSafety: number | null };
export type StressScenario = { id: string; label: string; before: StressMetrics; after: StressMetrics; reading: string; tone: 'good' | 'warn' | 'bad' };
export type StressView = { scenarios: StressScenario[]; bars: SensitivityBar[]; basePayback: number | null; horizon: number };

const pct = (value: number) => new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 }).format(value);
const points = (delta: number) => `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(Math.round(delta * 1000) / 10)} poin`;
const monthText = (value: number | null, horizon: number) => value === null ? `belum dalam ${horizon} bln` : `bulan ${value}`;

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

/** "12% → 40% (+28 poin)" for a ratio metric, or "Tidak tersedia" when either side could not be computed. */
export function ratioChange(before: number | null, after: number | null): string {
  if (before === null || after === null) return UNAVAILABLE;
  return `${pct(before)} → ${pct(after)} (${Math.abs(after - before) < 0.0005 ? 'tetap' : points(after - before)})`;
}

export function paybackChange(before: number | null, after: number | null, horizon: number): string {
  const text = `${monthText(before, horizon)} → ${monthText(after, horizon)}`;
  if (before !== null && after !== null) return `${text} (${after === before ? 'tetap' : `${after > before ? '+' : '−'}${Math.abs(after - before)} bln`})`;
  return text;
}

export function stressMetricRows({ before, after }: StressScenario, horizon: number) {
  const transactions = (count: number | null) => count === null ? UNAVAILABLE : count.toLocaleString('id-ID') + ' transaksi/hari';
  return [
    { label: 'Titik impas', value: transactions(before.breakEven) + ' \u2192 ' + transactions(after.breakEven) },
    { label: 'Balik modal', value: paybackChange(before.payback, after.payback, horizon) },
    { label: 'Peluang kas habis', value: ratioChange(before.cashOut, after.cashOut) },
    { label: 'ROI', value: ratioChange(before.roi, after.roi) },
    { label: 'Profit Margin', value: ratioChange(before.profitMargin, after.profitMargin) },
    { label: 'Margin of Safety', value: ratioChange(before.marginOfSafety, after.marginOfSafety) },
  ];
}

const toneOf = (cashOut: number): StressScenario['tone'] => cashOut < 0.1 ? 'good' : cashOut < 0.3 ? 'warn' : 'bad';

function cashClause(before: number, after: number): string {
  if (Math.abs(after - before) < 0.005) return `peluang kas habis hampir tidak berubah (${pct(after)})`;
  return `peluang kas habis ${after > before ? 'naik' : 'turun'} dari ${pct(before)} jadi ${pct(after)}`;
}

/** One plain-Indonesian line: the metric each stress hits hardest, then the cash-out chance. */
export function readStress(id: string, before: StressMetrics, after: StressMetrics, horizon: number): string {
  const cash = cashClause(before.cashOut, after.cashOut);
  if (id === 'sales-30') {
    const mos = after.marginOfSafety;
    const lead = mos === null ? 'margin of safety tidak bisa dihitung' : mos < 0 ? `penjualan jadi ${pct(Math.abs(mos))} di bawah titik impas` : `penjualan hanya boleh turun ${pct(mos)} lagi sebelum impas`;
    return `Jika penjualan turun 30%, ${lead}, dan ${cash}.`;
  }
  if (id === 'fixed-20') {
    const pm = after.profitMargin;
    const lead = pm === null ? 'profit margin tidak bisa dihitung' : pm < 0 ? 'usaha merugi secara operasional' : `profit margin menyusut jadi ${pct(pm)}`;
    return `Jika biaya tetap naik 20%, ${lead}, dan ${cash}.`;
  }
  if (id === 'ramp-3') {
    const lead = after.payback === null ? `investasi belum kembali dalam ${horizon} bulan` : before.payback === null ? `balik modal tercapai di bulan ${after.payback}` : after.payback === before.payback ? 'waktu balik modal tidak bergeser' : `balik modal mundur dari bulan ${before.payback} ke bulan ${after.payback}`;
    return `Jika penjualan butuh 3 bulan lebih lama untuk normal, ${lead}, dan ${cash}.`;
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
