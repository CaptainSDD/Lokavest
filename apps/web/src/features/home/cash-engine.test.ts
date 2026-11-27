import { expect, it } from 'vitest';
import { runSimulation } from '@framing/scoring';
import { simulateCash, toFinanceInput, type CashInput } from './cash-engine';
const input: CashInput = { sales: { price: 20000, customersLow: 10, customersHigh: 14, days: 20, source: 'manual' }, costs: { equipment: 1000000, renovation: 0, deposit: 0, hpp: 5000, rent: 500000, wages: 0, utilities: 0, internet: 0, other: 0, source: 'manual' }, funding: { ownCapital: 2000000, usesLoan: false } };
const settings = { months: 12 as const, salesChange: 0, seed: 42 };

it('gives exactly the numbers of the packages/scoring engine', () => {
  const web = simulateCash(input, settings, 200);
  const engine = runSimulation(toFinanceInput(input, settings, 200));
  expect(web.months.slice(1)).toEqual(engine.months);
  expect(web.payback).toEqual(engine.payback);
  expect(web.depletedProbability).toBe(engine.cashOutProbability);
  expect(web.finance.metrics).toEqual(engine.metrics);
});

it('converts HPP per transaction into a share of revenue and starts from cash after investment', () => {
  const finance = toFinanceInput({ ...input, sales: { ...input.sales, rampMonths: 4 } }, settings);
  expect(finance.cogsRate).toBe(0.25);
  expect(finance.initialInvestment).toBe(1000000);
  expect(finance.fixedMonthly).toBe(500000);
  expect(finance.rampMonths).toBe(4);
  const result = simulateCash(input, settings, 50);
  expect(result.startingCash).toBe(1000000);
  expect(result.months[0]).toEqual({ month: 0, p10: 1000000, p50: 1000000, p90: 1000000 });
  expect(result.months).toHaveLength(13);
});

it('does not count a starting balance of exactly zero as running out of cash', () => {
  const result = simulateCash({ ...input, funding: { ownCapital: 1000000, usesLoan: false } }, settings, 200);
  expect(result.startingCash).toBe(0);
  expect(result.depletedProbability).toBe(0);
  expect(result.issues).toEqual([]);
});

it('flags a capital shortfall instead of simulating it silently', () => {
  const result = simulateCash({ ...input, funding: { ownCapital: 0, usesLoan: false } }, settings, 8);
  expect(result.issues.some((issue) => issue.startsWith('Modal kurang'))).toBe(true);
});

it('includes the loan instalment in break-even and never treats capital as payback', () => {
  const loan: CashInput = { ...input, funding: { ownCapital: 0, usesLoan: true, principal: 1200000, annualRate: 0, months: 12 } };
  const result = simulateCash(loan, settings, 50);
  // (rent 500,000 + instalment 100,000) / ((20,000 − 5,000) × 20 days)
  expect(result.breakEvenCustomersExact).toBeCloseTo(2, 10);
  expect(result.installment).toBe(100000);
  const idle = simulateCash({ ...input, sales: { ...input.sales, customersLow: 0, customersHigh: 0 }, funding: { ownCapital: 1e9, usesLoan: false } }, settings, 8);
  expect(idle.medianPayback).toBeNull(); expect(idle.paybackProbability).toBe(0);
});

it('is reproducible, keeps percentiles ordered and reacts to the sales slider', () => {
  const a = simulateCash(input, settings, 100);
  expect(simulateCash(input, settings, 100)).toEqual(a);
  for (const month of a.months) { expect(month.p10).toBeLessThanOrEqual(month.p50); expect(month.p50).toBeLessThanOrEqual(month.p90); }
  expect(simulateCash(input, { ...settings, salesChange: -30 }, 100).months[12]!.p50).toBeLessThan(a.months[12]!.p50);
  expect(simulateCash(input, { ...settings, months: 18 }, 100).months).toHaveLength(19);
});

it('rejects invalid horizons and inputs and handles nonpositive margins', () => {
  expect(() => simulateCash(input, { ...settings, months: 1 as 12 }, 8)).toThrow('INVALID_CASH_INPUT');
  expect(() => simulateCash(input, { ...settings, salesChange: 101 }, 8)).toThrow();
  const noMargin = simulateCash({ ...input, costs: { ...input.costs, hpp: 30000 } }, settings, 8);
  expect(noMargin.breakEvenCustomers).toBeNull();
  expect(noMargin.issues.length).toBeGreaterThan(0);
});

it('moves price and fixed costs with the what-if sliders, keeping HPP in Rupiah per transaction', () => {
  const up = toFinanceInput(input, { ...settings, priceChange: 10, fixedChange: -20 });
  expect(up.price).toBeCloseTo(22000, 6);
  expect(up.cogsRate).toBeCloseTo(5000 / 22000, 10);
  expect(up.fixedMonthly).toBeCloseTo(400000, 6);
  const base = toFinanceInput(input, settings);
  expect(base.price).toBe(20000);
  expect(toFinanceInput(input, { ...settings, priceChange: 0, fixedChange: 0 })).toEqual(base);
});

it('changes the result, including payback and break-even, when a slider moves, and stays reproducible', () => {
  const base = simulateCash(input, settings, 200);
  const cheap = simulateCash(input, { ...settings, priceChange: -30 }, 200);
  const dear = simulateCash(input, { ...settings, priceChange: 30 }, 200);
  expect(dear.months[12]!.p50).toBeGreaterThan(base.months[12]!.p50);
  expect(cheap.months[12]!.p50).toBeLessThan(base.months[12]!.p50);
  expect(dear.breakEvenCustomersExact!).toBeLessThan(base.breakEvenCustomersExact!);
  const heavy = simulateCash(input, { ...settings, fixedChange: 30 }, 200);
  expect(heavy.breakEvenCustomersExact!).toBeGreaterThan(base.breakEvenCustomersExact!);
  expect(heavy.finance.metrics.roi.p50!).toBeLessThan(base.finance.metrics.roi.p50!);
  expect(simulateCash(input, { ...settings, priceChange: 30 }, 200)).toEqual(dear);
  // payback is part of the same result object, so it is recomputed on every slider move
  expect(dear.payback.moderate === null || base.payback.moderate === null || dear.payback.moderate <= base.payback.moderate).toBe(true);
});

it('rejects what-if values outside the slider ranges', () => {
  expect(() => simulateCash(input, { ...settings, priceChange: 31 }, 10)).toThrow('INVALID_CASH_INPUT');
  expect(() => simulateCash(input, { ...settings, fixedChange: 2.5 }, 10)).toThrow('INVALID_CASH_INPUT');
});

it('re-simulates fast enough for live sliders (PRD KPI #2: 300 ms)', () => {
  const start = performance.now();
  for (let i = 0; i < 5; i++) simulateCash(input, { months: 24, salesChange: 0, seed: 42, priceChange: i * 5 });
  expect((performance.now() - start) / 5).toBeLessThan(300);
});
