import { expect, it } from 'vitest';
import { simulateCash, type CashInput } from './cash-engine';
const input: CashInput = { sales: { price: 20000, customersLow: 10, customersHigh: 10, days: 20, source: 'manual' }, costs: { equipment: 1000000, renovation: 0, deposit: 0, hpp: 5000, rent: 500000, wages: 0, utilities: 0, internet: 0, other: 0, source: 'manual' }, funding: { ownCapital: 2000000, usesLoan: false } };
const settings = { months: 12 as const, salesChange: 0, seed: 42 };
it('accounts for initial funding/investment once and nets monthly cash correctly', () => {
  const result = simulateCash(input, settings, 32);
  expect(result.startingCash).toBe(1000000);
  expect(result.months[1]).toEqual({ month: 1, p10: 3500000, p50: 3500000, p90: 3500000 });
  expect(result.months[12]?.p50).toBe(31000000);
  expect(result.breakEvenCustomers).toBe(2);
  expect(result.medianPayback).toBe(1);
  expect(result.depletedProbability).toBe(0);
});
it('stops debt payments after tenor and handles interest-free and annuity debt', () => {
  const noSales = { ...input, sales: { ...input.sales, customersLow: 0, customersHigh: 0 }, costs: { ...input.costs, rent: 0 }, funding: { ownCapital: 0, usesLoan: true as const, principal: 1200000, annualRate: 0, months: 2 } };
  const result = simulateCash(noSales, settings, 8);
  expect(result.months[0]?.p50).toBe(200000);
  expect(result.months[1]?.p50).toBe(-400000);
  expect(result.months[2]?.p50).toBe(-1000000);
  expect(result.months[12]?.p50).toBe(-1000000);
  const interest = simulateCash({ ...noSales, funding: { ...noSales.funding, annualRate: 12, months: 1 } }, settings, 8);
  expect(interest.months[1]?.p50).toBeCloseTo(-1012000, 5);
});
it('is reproducible, keeps percentiles ordered and shares draws across horizons', () => {
  const variable = { ...input, sales: { ...input.sales, customersHigh: 40 } };
  const a = simulateCash(variable, settings, 100), b = simulateCash(variable, { ...settings, months: 24 }, 100);
  expect(simulateCash(variable, settings, 100)).toEqual(a);
  expect(b.months.slice(0, 13)).toEqual(a.months);
  for (const month of a.months) { expect(month.p10).toBeLessThanOrEqual(month.p50); expect(month.p50).toBeLessThanOrEqual(month.p90); }
  expect(simulateCash(variable, { ...settings, salesChange: -30 }, 100).months[12]!.p50).toBeLessThan(a.months[12]!.p50);
});
it('counts an initial cash deficit and never treats capital as investment payback', () => {
  const result = simulateCash({ ...input, funding: { ownCapital: 0, usesLoan: false } }, settings, 8);
  expect(result.depletedProbability).toBe(1);
  const idle = simulateCash({ ...input, sales: { ...input.sales, customersLow: 0, customersHigh: 0 }, funding: { ownCapital: 1e9, usesLoan: false } }, settings, 8);
  expect(idle.medianPayback).toBeNull(); expect(idle.paybackProbability).toBe(0);
});
it('rejects invalid horizons and inputs and handles nonpositive margins', () => {
  expect(() => simulateCash(input, { ...settings, months: 1 as 12 }, 8)).toThrow('INVALID_CASH_INPUT');
  expect(() => simulateCash(input, { ...settings, salesChange: 101 }, 8)).toThrow();
  expect(simulateCash({ ...input, costs: { ...input.costs, hpp: 30000 } }, settings, 8).breakEvenCustomers).toBeNull();
});
