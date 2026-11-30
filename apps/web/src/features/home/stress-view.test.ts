import { expect, it } from 'vitest';
import { runSimulation } from '@framing/scoring';
import { toFinanceInput, simulateCash, type CashInput } from './cash-engine';
import { buildStress, paybackChange, ratioChange, readStress, stressMetricRows, type StressMetrics } from './stress-view';

const input: CashInput = { sales: { price: 20000, customersLow: 10, customersHigh: 14, days: 25, source: 'manual' }, costs: { equipment: 1000000, renovation: 0, deposit: 0, hpp: 5000, rent: 1500000, wages: 0, utilities: 0, internet: 0, other: 0, source: 'manual' }, funding: { ownCapital: 3000000, usesLoan: false } };
import type { CashScenario, CashSettings } from './cash-engine';
const settings: Pick<CashSettings, 'months' | 'salesChange' | 'seed'> & CashScenario = { months: 12, salesChange: 0, seed: 42 };
const run = (s = settings) => buildStress(input, s, simulateCash(input, s, 300).finance);

it('gives three presets with before = the base case and a reading each', () => {
  const view = run();
  expect(view.scenarios.map((s) => s.id)).toEqual(['sales-30', 'fixed-20', 'ramp-3']);
  const base = simulateCash(input, settings).finance;
  for (const s of view.scenarios) { expect(s.before.cashOut).toBe(base.cashOutProbability); expect(s.reading.length).toBeGreaterThan(20); }
});

it('makes a sales or cost shock no better than the base case', () => {
  const [sales, fixed] = run().scenarios;
  expect(sales!.after.cashOut).toBeGreaterThanOrEqual(sales!.before.cashOut);
  expect(sales!.after.marginOfSafety!).toBeLessThan(sales!.before.marginOfSafety!);
  expect(fixed!.after.profitMargin!).toBeLessThan(fixed!.before.profitMargin!);
});

it('applies the preset on top of the customer slider instead of replacing it', () => {
  const s = { ...settings, salesChange: -20 };
  const view = buildStress(input, s, simulateCash(input, s).finance);
  const expected = runSimulation({ ...toFinanceInput(input, { ...s, salesChange: 0 }), customersLow: 10 * 0.8, customersHigh: 14 * 0.8, shocks: { sales: 0.7 } });
  expect(view.scenarios[0]!.after.cashOut).toBe(expected.cashOutProbability);
  expect(view.scenarios[0]!.after.roi).toBe(expected.metrics.roi.p50);
});

it('sorts tornado bars by swing, largest first, and reacts to inputs', () => {
  const view = run();
  expect(view.bars).toHaveLength(4);
  expect(view.bars.map((b) => b.swing)).toEqual([...view.bars.map((b) => b.swing)].sort((a, b) => b - a));
  const higherFixed = run({ ...settings, fixedChange: 30 });
  expect(higherFixed.basePayback === null || view.basePayback === null || higherFixed.basePayback >= view.basePayback).toBe(true);
});

it('formats changes and never turns an unavailable metric into 0', () => {
  expect(ratioChange(null, 0.1)).toBe('Tidak tersedia');
  expect(ratioChange(0.1, 0.1)).toContain('tetap');
  expect(ratioChange(0.1, 0.4)).toBe('10% → 40%');
  expect(paybackChange(5, 8, 12)).toContain('mundur 3 bulan');
  expect(paybackChange(5, null, 12)).toBe('bulan 5 → belum dalam 12 bulan');
});

it('reads each preset in plain Indonesian', () => {
  const m = (o: Partial<StressMetrics>): StressMetrics => ({ breakEven: 4, payback: 6, cashOut: 0.05, roi: 0.5, profitMargin: 0.2, marginOfSafety: 0.3, ...o });
  expect(readStress('sales-30', m({}), m({ marginOfSafety: -0.1, cashOut: 0.5 }), 12)).toContain('di bawah batas supaya tidak rugi');
  expect(readStress('fixed-20', m({}), m({ profitMargin: -0.1 }), 12)).toContain('merugi');
  expect(readStress('ramp-3', m({}), m({ payback: null }), 12)).toContain('belum kembali dalam 12 bulan');
});

it('shows the impact of costs on the minimum daily transactions and keeps unavailable thresholds explicit', () => {
  const [sales, fixed, ramp] = run().scenarios;
  expect(stressMetricRows(sales!, 12)[0]).toEqual({ label: 'Pembeli minimal supaya tidak rugi', value: '4 pembeli/hari \u2192 4 pembeli/hari' });
  expect(stressMetricRows(fixed!, 12)[0]?.value).toBe('4 pembeli/hari \u2192 5 pembeli/hari');
  expect(stressMetricRows(ramp!, 12)[0]?.value).toBe('4 pembeli/hari \u2192 4 pembeli/hari');
  expect(stressMetricRows({ ...fixed!, after: { ...fixed!.after, breakEven: null } }, 12)[0]?.value)
    .toBe('4 pembeli/hari \u2192 Tidak tersedia');
});
