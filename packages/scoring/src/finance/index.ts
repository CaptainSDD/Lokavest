export * from './types.js';
export { CATEGORY_TEMPLATES, DEMAND_MODEL, MONTE_CARLO, SENSITIVITY_STEP, STRESS_PRESETS } from './constants.js';
export { estimateCustomers } from './demand.js';
export { aggregateMetrics, marginOfSafety, profitMargin, roi, runMetrics, spread } from './metrics.js';
export { monthlyInstallment, totalInterest } from './loan.js';
export { createRng, percentile } from './rng.js';
export { breakEvenCustomers, deterministicPayback, rampFactor, runSimulation, validateFinanceInput } from './simulate.js';
export { sensitivity, stressTests } from './stress.js';
export {
  allowedNumbers,
  buildFinanceNarrative,
  extractNumbers,
  formatMoney,
  hasPromise,
  narrativeIsSafe,
  narrativeNumbersAreGrounded,
  type FinanceNarrative,
  type FinanceSummary,
} from './narrative.js';
