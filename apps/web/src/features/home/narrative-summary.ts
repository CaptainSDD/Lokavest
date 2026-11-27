import type { FinanceSummary } from '@framing/scoring';
import type { CashResult } from './cash-engine';
import type { LocationSignalSnapshot } from './plans';
import type { StressView } from './stress-view';

const oneDecimal = (value: number) => Math.round(value * 10) / 10;
const toPct = (ratio: number | null) => ratio === null || !Number.isFinite(ratio) ? null : oneDecimal(ratio * 100);

/**
 * The numbers the explanation may use, taken from the simulation that is on
 * screen. Only the category and numbers leave the browser: no plan name,
 * address or coordinates. Returns `null` when the break-even point cannot be
 * computed, because the explanation would have nothing true to say about it.
 */
export function buildFinanceSummary(args: {
  category: string;
  signal?: LocationSignalSnapshot;
  sales: { customersLow: number; customersHigh: number };
  salesChange: number;
  result: CashResult;
  horizon: number;
  stress: Pick<StressView, 'scenarios'>;
}): FinanceSummary | null {
  const { result, horizon, signal } = args;
  const breakEven = result.breakEvenCustomersExact;
  const last = result.months[result.months.length - 1];
  if (breakEven === null || !last) return null;
  const { roi, profitMargin, marginOfSafety } = result.finance.metrics;
  return {
    categoryLabel: args.category.slice(0, 60) || 'Usaha kecil',
    horizonMonths: horizon,
    hasLocationData: signal !== undefined,
    ...(signal === undefined ? {} : { locationScore: signal.score, confidence: signal.confidence }),
    initialInvestment: result.investment,
    openingCash: result.startingCash,
    monthlyInstallment: result.installment,
    breakEvenCustomersPerDay: oneDecimal(breakEven),
    medianCustomersPerDay: oneDecimal(((args.sales.customersLow + args.sales.customersHigh) / 2) * (1 + args.salesChange / 100)),
    paybackConservative: result.payback.conservative,
    paybackModerate: result.payback.moderate,
    paybackOptimistic: result.payback.optimistic,
    cashOutPct: Math.round(result.depletedProbability * 100),
    roiPct: toPct(roi.p50),
    profitMarginPct: toPct(profitMargin.p50),
    marginOfSafetyPct: toPct(marginOfSafety.p50),
    endCashP10: last.p10,
    endCashP50: last.p50,
    endCashP90: last.p90,
    stress: args.stress.scenarios.slice(0, 6).map((s) => ({ label: s.label.slice(0, 80), paybackModerate: s.after.payback, cashOutPct: Math.round(s.after.cashOut * 100) })),
  };
}
