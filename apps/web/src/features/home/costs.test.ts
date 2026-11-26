import { expect, it, vi } from 'vitest';
import { costSummary, exampleCosts, initialCostFields, isCostAssumptions } from './costs';
import { readPlans } from './plans';
const sales = { price: 20000, customersLow: 10, customersHigh: 30, days: 26, source: 'manual' as const };

it('subtracts transaction costs and monthly fixed costs without deducting investment', () => {
  const costs = exampleCosts('Makanan & minuman');
  expect(costSummary(costs, sales)).toEqual({ investment: 13000000, fixed: 4400000,
    low: { revenue: 5200000, hpp: 2080000, fixed: 4400000, profit: -1280000 },
    high: { revenue: 15600000, hpp: 6240000, fixed: 4400000, profit: 4960000 } });
});
it('handles zero customers and HPP greater than price without sorting scenario endpoints', () => {
  const costs = { ...exampleCosts('Toko retail'), hpp: 25000 };
  const summary = costSummary(costs, { ...sales, customersLow: 0 });
  expect(summary.low.profit).toBe(-summary.fixed);
  expect(summary.high.profit).toBeLessThan(summary.low.profit);
});
it('accepts explicit zero and rejects corrupt cost values', () => {
  const costs = exampleCosts('Jasa laundry');
  expect(isCostAssumptions({ ...costs, rent: 0 })).toBe(true);
  for (const changes of [{ rent: -1 }, { hpp: 1.5 }, { equipment: Infinity }, { hpp: 1_000_000_001 }, { wages: undefined }]) expect(isCostAssumptions({ ...costs, ...changes })).toBe(false);
});
it('preserves legacy totals without inventing a cost breakdown or treating blanks as zero', () => {
  expect(initialCostFields({ rent: 1500000, operating: 2500000 })).toMatchObject({ rent: '1500000', other: '2500000', hpp: '', wages: '' });
  expect(initialCostFields({ costs: exampleCosts('Jasa lainnya'), rent: 10 }).rent).toBe('1500000');
});
it('retains an old draft while sanitizing corrupt optional cost assumptions', () => {
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify([{ id: 'old', name: 'Old', category: 'Retail', location: '', status: 'draft', step: 4, rent: 25, costs: { rent: -1 } }]) });
  try { const plans = readPlans('test'); expect(plans).toHaveLength(1); expect(plans[0]?.costs).toBeUndefined(); expect(plans[0]?.rent).toBe(25); } finally { vi.unstubAllGlobals(); }
});
