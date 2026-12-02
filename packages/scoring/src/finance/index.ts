export * from './types.js';
export const FINANCE_MODEL_VERSION: string = '1';

export { CATEGORY_TEMPLATES, DEMAND_MODEL, MONTE_CARLO, SENSITIVITY_STEP, STRESS_PRESETS } from './constants.js';
export { estimateCustomers } from './demand.js';
export { aggregateMetrics, marginOfSafety, profitMargin, roi, runMetrics, spread } from './metrics.js';
export { monthlyInstallment, totalInterest } from './loan.js';
export { createRng, percentile } from './rng.js';
export { breakEvenCustomers, deterministicPayback, rampFactor, runSimulation, validateFinanceInput } from './simulate.js';
export { sensitivity, stressTests } from './stress.js';
export {
  buildFinanceNarrative,
  customerCounts,
  explanationFacts,
  explanationIsSafe,
  fillExplanation,
  formatMoney,
  narrativeIsSafe,
  type FinanceNarrative,
  type FinanceSummary,
} from './narrative.js';
