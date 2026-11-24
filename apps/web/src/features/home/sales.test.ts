import { expect, it, vi } from 'vitest';
import { exampleSales, isSalesAssumptions, monthlyRevenue } from './sales';
import { readPlans } from './plans';

it('calculates gross monthly revenue at both range endpoints', () => {
  expect(monthlyRevenue({ price: 20000, customersLow: 10, customersHigh: 30, days: 26, source: 'manual' })).toEqual({ low: 5200000, high: 15600000 });
});
it('allows no customers but rejects reversed, fractional, and unsafe inputs', () => {
  const valid = exampleSales('Jasa laundry');
  expect(isSalesAssumptions({ ...valid, customersLow: 0, customersHigh: 0 })).toBe(true);
  for (const changes of [{ customersLow: 31 }, { price: 0 }, { days: 32 }, { days: 1.5 }, { price: Infinity }, { customersHigh: 100001 }]) expect(isSalesAssumptions({ ...valid, ...changes })).toBe(false);
});
it('keeps illustrative defaults marked and preserves old drafts with corrupt sales', () => {
  expect(exampleSales('Jasa laundry')).toMatchObject({ price: 30000, source: 'example' });
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify([{ id: 'old', name: 'Old', category: 'Retail', location: '', status: 'draft', step: 3, sales: { price: -20 } }]) });
  try { const plans = readPlans('test'); expect(plans).toHaveLength(1); expect(plans[0]?.sales).toBeUndefined(); } finally { vi.unstubAllGlobals(); }
});
