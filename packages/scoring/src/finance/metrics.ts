import { percentile } from './rng.js';
import type { MetricSpread, RunMetrics, RunMetricsInput, SimulationMetrics } from './types.js';

/** A finite number, or `null` when the value cannot be computed (NaN, ±Infinity, undefined). */
function finiteOrNull(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

/**
 * Return on Investment over the horizon, as a ratio (0.25 = 25%):
 * accumulated operating profit ÷ initial investment. Operating profit is
 * revenue × (1 − COGS) − fixed costs, before loan instalments (same basis as
 * payback). `null` when the investment is zero or negative.
 */
export function roi(totalOperatingProfit: number, initialInvestment: number): number | null {
  if (!(initialInvestment > 0)) return null;
  return finiteOrNull(totalOperatingProfit / initialInvestment);
}

/**
 * Profit Margin as a ratio: operating profit ÷ revenue over the horizon.
 * `null` when revenue is zero or negative.
 */
export function profitMargin(totalOperatingProfit: number, totalRevenue: number): number | null {
  if (!(totalRevenue > 0)) return null;
  return finiteOrNull(totalOperatingProfit / totalRevenue);
}

/**
 * Margin of Safety as a ratio: (projected sales − break-even sales) ÷ projected
 * sales. Negative = projected sales are below break-even. `null` when projected
 * sales are zero or negative, or break-even cannot be reached (Infinity/NaN).
 */
export function marginOfSafety(projectedSales: number, breakEvenSales: number): number | null {
  if (!(projectedSales > 0) || !Number.isFinite(breakEvenSales)) return null;
  return finiteOrNull((projectedSales - breakEvenSales) / projectedSales);
}

/** All three metrics for one run. */
export function runMetrics(input: RunMetricsInput): RunMetrics {
  return {
    roi: roi(input.totalOperatingProfit, input.initialInvestment),
    profitMargin: profitMargin(input.totalOperatingProfit, input.totalRevenue),
    marginOfSafety: marginOfSafety(input.projectedMonthlyRevenue, input.breakEvenMonthlyRevenue),
  };
}

/**
 * P10 / P50 / P90 of one metric across runs, ignoring runs where it could not be
 * computed. p50 is the headline (moderate) value. All `null` when no run is
 * computable; `computableShare` says how many runs the spread rests on.
 */
export function spread(values: ArrayLike<number | null>): MetricSpread {
  const usable: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v !== null && v !== undefined && Number.isFinite(v)) usable.push(v);
  }
  const computableShare = values.length > 0 ? usable.length / values.length : 0;
  if (usable.length === 0) return { p10: null, p50: null, p90: null, computableShare };
  usable.sort((a, b) => a - b);
  return {
    p10: percentile(usable, 0.1),
    p50: percentile(usable, 0.5),
    p90: percentile(usable, 0.9),
    computableShare,
  };
}

/** Aggregates per-run metrics into P10/P50/P90 for each indicator. */
export function aggregateMetrics(runs: readonly RunMetrics[]): SimulationMetrics {
  return {
    roi: spread(runs.map((r) => r.roi)),
    profitMargin: spread(runs.map((r) => r.profitMargin)),
    marginOfSafety: spread(runs.map((r) => r.marginOfSafety)),
  };
}
