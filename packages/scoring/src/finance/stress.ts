import { SENSITIVITY_STEP, STRESS_PRESETS } from './constants.js';
import { runSimulation } from './simulate.js';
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
 * largest swing first. Each variation uses the same seed and run count.
 */
export function sensitivity(input: FinanceInput): SensitivityBar[] {
  const step = SENSITIVITY_STEP;
  const scale = (k: 'price' | 'sales' | 'cogs' | 'fixed', f: number): FinanceInput => {
    switch (k) {
      case 'price':
        // HPP is a cost per customer in Rupiah: a price change leaves it as it is,
        // so its share of the new price moves the other way. Capped like `cogs`.
        return { ...input, price: input.price * f, cogsRate: Math.min(0.95, input.cogsRate / f) };
      case 'sales':
        return { ...input, customersLow: input.customersLow * f, customersHigh: input.customersHigh * f };
      case 'cogs':
        return { ...input, cogsRate: Math.min(0.95, input.cogsRate * f) };
      case 'fixed':
        return { ...input, fixedMonthly: input.fixedMonthly * f };
    }
  };
  const variables = [
    { id: 'sales', label: 'Pembeli per hari', worse: 1 - step, better: 1 + step },
    { id: 'price', label: 'Harga jual', worse: 1 - step, better: 1 + step },
    { id: 'cogs', label: 'Biaya bahan per pembeli', worse: 1 + step, better: 1 - step },
    { id: 'fixed', label: 'Biaya rutin', worse: 1 + step, better: 1 - step },
  ] as const;
  const miss = input.horizonMonths + 1;
  return variables
    .map((v) => {
      const worse = runSimulation(scale(v.id, v.worse)).payback.moderate;
      const better = runSimulation(scale(v.id, v.better)).payback.moderate;
      return { id: v.id, label: v.label, worse, better, swing: (worse ?? miss) - (better ?? miss) };
    })
    .sort((a, b) => b.swing - a.swing);
}
