import type { BusinessType } from '../types.js';

/** `contoh` = illustrative figure with no cited source. `literatur` = has `reference`. */
export type CostSource = 'contoh' | 'literatur';

export interface CostItem {
  id: string;
  label: string;
  /** Rupiah. One-off for investment items, per month for fixed costs. */
  amount: number;
  source: CostSource;
  reference?: string;
}

export interface CategoryTemplate {
  businessType: BusinessType;
  label: string;
  /** Average spend per transaction, Rp. */
  price: number;
  /** Cost of goods sold as a share of revenue, 0–0.95. */
  cogsRate: number;
  daysPerMonth: number;
  /** Customers per day a site with Demand Fit 100 and no competition could serve. */
  capacityPerDay: number;
  /** Months until sales reach steady state, before competition lengthens it. */
  baseRampMonths: number;
  investment: CostItem[];
  fixed: CostItem[];
}

/** What the location engine says; every field is on the 0–100 / ratio scales of LocationScoreResult. */
export interface LocationSignal {
  demandFit: number;
  saturationRatio: number;
  confidence: number;
}

export interface CustomerEstimate {
  low: number;
  mid: number;
  high: number;
  /** Share of demand left after competitors, 0.35–1. */
  share: number;
  /** Months to steady-state sales. */
  rampMonths: number;
  /** Relative half-width of the low–high band. Wider when data is thinner. */
  halfWidth: number;
}

export interface Shocks {
  /** Multiplies customers. 0.7 = sales fall 30%. */
  sales: number;
  /** Multiplies monthly fixed costs. */
  fixedCost: number;
  /** Months added to ramp-up. */
  extraRampMonths: number;
}

export interface FinanceInput {
  customersLow: number;
  customersHigh: number;
  /** Average spend per transaction, Rp. */
  price: number;
  cogsRate: number;
  daysPerMonth: number;
  /** Monthly fixed costs, Rp, before any loan instalment. */
  fixedMonthly: number;
  initialInvestment: number;
  equity: number;
  loanPrincipal: number;
  /** Percent per year. */
  annualRatePct: number;
  tenorMonths: number;
  rampMonths: number;
  horizonMonths: 12 | 18 | 24;
  runs: number;
  seed: number;
  shocks?: Partial<Shocks>;
}

export interface MonthPercentiles {
  month: number;
  /** Conservative: 10% of runs end the month with less cash than this. */
  p10: number;
  /** Moderate: the median. */
  p50: number;
  /** Optimistic: 90% of runs end the month with less cash than this. */
  p90: number;
}

export interface ScenarioMonths {
  /** `null` = not paid back within the horizon in that scenario. */
  conservative: number | null;
  moderate: number | null;
  optimistic: number | null;
}

export interface FinanceResult {
  horizonMonths: number;
  runs: number;
  seed: number;
  /** Equity + loan − investment: cash left to run on at month 0. */
  openingCash: number;
  monthlyInstallment: number;
  totalInterest: number;
  /** Steady-state customers per day at which revenue covers COGS, fixed costs and the instalment. */
  breakEvenCustomersPerDay: number;
  /** Share of runs whose cash balance goes below zero in any month. */
  cashOutProbability: number;
  /** Share of runs that recover the initial investment within the horizon. */
  paybackReachedProbability: number;
  payback: ScenarioMonths;
  /** ROI, Profit Margin and Margin of Safety across runs. See `docs/finance.md`. */
  metrics: SimulationMetrics;
  months: MonthPercentiles[];
}

export interface StressOutcome {
  id: string;
  label: string;
  result: FinanceResult;
}

export interface SensitivityBar {
  id: string;
  label: string;
  /** Payback month when the variable is 20% worse / better. `null` = not within the horizon. */
  worse: number | null;
  better: number | null;
  /** Spread used to sort, treating "not paid back" as horizon + 1. */
  swing: number;
}

/** What one simulation run contributes to ROI, Profit Margin and Margin of Safety. */
export interface RunMetricsInput {
  /** Σ over the horizon of revenue × (1 − COGS) − fixed costs, Rp, before loan instalments. */
  totalOperatingProfit: number;
  /** Σ revenue over the horizon, Rp. */
  totalRevenue: number;
  initialInvestment: number;
  /** Steady-state monthly revenue (no ramp-up, no monthly noise), Rp. */
  projectedMonthlyRevenue: number;
  /** Monthly revenue at which gross margin pays fixed costs and the instalment, Rp. */
  breakEvenMonthlyRevenue: number;
}

/** Ratios (0.25 = 25%). `null` = not computable, shown as "tidak tersedia", never as 0. */
export interface RunMetrics {
  roi: number | null;
  profitMargin: number | null;
  marginOfSafety: number | null;
}

export interface MetricSpread {
  /** Conservative. */
  p10: number | null;
  /** Moderate: the headline value. */
  p50: number | null;
  /** Optimistic. */
  p90: number | null;
  /** Share of runs where the metric could be computed, 0–1. */
  computableShare: number;
}

export interface SimulationMetrics {
  roi: MetricSpread;
  profitMargin: MetricSpread;
  marginOfSafety: MetricSpread;
}
