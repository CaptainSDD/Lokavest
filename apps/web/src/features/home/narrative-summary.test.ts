import { expect, it } from 'vitest';
import { narrativeIsSafe, buildFinanceNarrative } from '@framing/scoring';
import { simulateCash, type CashInput, type CashSettings, type CashScenario } from './cash-engine';
import { buildStress } from './stress-view';
import { buildFinanceSummary } from './narrative-summary';

const input: CashInput = { sales: { price: 20000, customersLow: 10, customersHigh: 14, days: 25, source: 'manual' }, costs: { equipment: 1000000, renovation: 0, deposit: 0, hpp: 5000, rent: 1500000, wages: 0, utilities: 0, internet: 0, other: 0, source: 'manual' }, funding: { ownCapital: 3000000, usesLoan: false } };
const settings: Pick<CashSettings, 'months' | 'salesChange' | 'seed'> & CashScenario = { months: 12, salesChange: 0, seed: 42 };
const result = simulateCash(input, settings, 300);
const stress = buildStress(input, settings, result.finance);
const make = () => buildFinanceSummary({ category: 'Laundry', sales: input.sales, salesChange: 0, result, horizon: 12, stress });

it('builds the summary from the engine result, with P50 ROI, margin and safety as percent', () => {
  const s = make()!;
  const m = result.finance.metrics;
  expect(s.roiPct).toBe(m.roi.p50 === null ? null : Math.round(m.roi.p50 * 1000) / 10);
  expect(s.profitMarginPct).toBe(m.profitMargin.p50 === null ? null : Math.round(m.profitMargin.p50 * 1000) / 10);
  expect(s.marginOfSafetyPct).toBe(m.marginOfSafety.p50 === null ? null : Math.round(m.marginOfSafety.p50 * 1000) / 10);
  expect(s.medianCustomersPerDay).toBe(12);
  expect(s.hasLocationData).toBe(false);
  expect(s.stress).toHaveLength(3);
});

it('sends only numbers and the category: no name, address or coordinates', () => {
  const keys = Object.keys(make()!);
  expect(keys.filter((k) => /name|nama|address|alamat|lat|lng|email|uid/i.test(k))).toEqual([]);
});

it('yields a template that passes its own validation, and null when break-even is not computable', () => {
  const s = make()!;
  expect(narrativeIsSafe(buildFinanceNarrative(s), s)).toBe(true);
  expect(buildFinanceSummary({ category: 'Laundry', sales: input.sales, salesChange: 0, result: { ...result, breakEvenCustomersExact: null }, horizon: 12, stress })).toBeNull();
});
