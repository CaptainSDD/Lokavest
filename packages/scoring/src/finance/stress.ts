import { SENSITIVITY_STEP, STRESS_PRESETS } from './constants.js';
import { deterministicPayback, runSimulation } from './simulate.js';
import type { FinanceInput, SensitivityBar, StressOutcome } from './types.js';

/** Runs each stress preset with the same seed as the base case, so differences are the shock, not luck. */
export function stressTests(input: FinanceInput): StressOutcome[] {
  return STRESS_PRESETS.map((preset) => ({
    id: preset.id,
    label: preset.label,
    result: runSimulation({ ...input, shocks: { ...input.shocks, ...preset.shocks } }),
  }));
}

/**
 * Tornado data: payback month with each variable 20% worse and 20% better,
 * largest swing first. Deterministic (median path), so it is cheap enough to
 * recompute while a slider moves.
 */
export function sensitivity(input: FinanceInput): SensitivityBar[] {
  const step = SENSITIVITY_STEP;
  const scale = (k: 'price' | 'sales' | 'cogs' | 'fixed', f: number): FinanceInput => {
    switch (k) {
      case 'price':
        return { ...input, price: input.price * f };
      case 'sales':
        return { ...input, customersLow: input.customersLow * f, customersHigh: input.customersHigh * f };
      case 'cogs':
        return { ...input, cogsRate: Math.min(0.95, input.cogsRate * f) };
      case 'fixed':
        return { ...input, fixedMonthly: input.fixedMonthly * f };
    }
  };
  const variables = [
    { id: 'sales', label: 'Pelanggan per hari', worse: 1 - step, better: 1 + step },
    { id: 'price', label: 'Harga per transaksi', worse: 1 - step, better: 1 + step },
    { id: 'cogs', label: 'HPP', worse: 1 + step, better: 1 - step },
    { id: 'fixed', label: 'Biaya tetap', worse: 1 + step, better: 1 - step },
  ] as const;
  const miss = input.horizonMonths + 1;
  return variables
    .map((v) => {
      const worse = deterministicPayback(scale(v.id, v.worse));
      const better = deterministicPayback(scale(v.id, v.better));
      return { id: v.id, label: v.label, worse, better, swing: (worse ?? miss) - (better ?? miss) };
    })
    .sort((a, b) => b.swing - a.swing);
}
