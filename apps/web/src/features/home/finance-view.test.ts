import { describe, expect, it } from 'vitest';
import { runSimulation, type FinanceInput } from '@framing/scoring';
import { applyAdjust, chartGeometry, compareLocations, NO_ADJUST, paybackText, toSummary, analyse } from './finance-view';
import { buildFinanceInput, defaultCapital, defaultCosts, seedFor } from './finance-plan';
import type { Plan } from './plans';

const input: FinanceInput = {
  customersLow: 40, customersHigh: 60, price: 20_000, cogsRate: 0.4, daysPerMonth: 25, fixedMonthly: 5_000_000,
  initialInvestment: 30_000_000, equity: 40_000_000, loanPrincipal: 0, annualRatePct: 0, tenorMonths: 0,
  rampMonths: 0, horizonMonths: 12, runs: 300, seed: 3,
};

describe('adjust', () => {
  it('leaves the input alone at 1 and scales only what the sliders control', () => {
    expect(applyAdjust(input, NO_ADJUST)).toEqual(input);
    const a = applyAdjust(input, { sales: 0.5, price: 1.1, fixed: 2 });
    expect(a.customersLow).toBe(20);
    expect(a.customersHigh).toBe(30);
    expect(a.price).toBeCloseTo(22_000);
    expect(a.fixedMonthly).toBe(10_000_000);
    expect(a.initialInvestment).toBe(input.initialInvestment);
  });
});

describe('compareLocations', () => {
  const r = (moderate: number | null) => ({ ...runSimulation(input), payback: { conservative: moderate, moderate, optimistic: moderate } });
  it('needs a 2-month gap to name a winner', () => {
    expect(compareLocations(r(4), r(7)).winner).toBe('a');
    expect(compareLocations(r(9), r(5)).winner).toBe('b');
    expect(compareLocations(r(5), r(6)).winner).toBe('tie');
  });
  it('treats "never pays back" explicitly', () => {
    expect(compareLocations(r(null), r(10)).winner).toBe('b');
    expect(compareLocations(r(8), r(null)).winner).toBe('a');
    expect(compareLocations(r(null), r(null)).winner).toBe('tie');
  });
});

describe('chart and text', () => {
  it('draws a closed band and a median line inside the plot', () => {
    const { months, openingCash } = runSimulation(input);
    const g = chartGeometry(months, openingCash, 640, 300);
    expect(g.band.startsWith('M')).toBe(true);
    expect(g.band.endsWith('Z')).toBe(true);
    expect(g.median.split('L')).toHaveLength(months.length + 1);
    expect(g.xTicks[0]?.label).toBe('Awal');
    expect(g.zeroY).toBeGreaterThan(g.plot.top);
    expect(g.zeroY).toBeLessThan(g.plot.bottom);
  });
  it('names a missing payback instead of leaving it blank', () => {
    expect(paybackText(null, 18)).toBe('tidak balik modal dalam 18 bulan');
    expect(paybackText(7, 18)).toBe('bulan ke-7');
  });
});

describe('plan → engine', () => {
  const costs = defaultCosts('laundry');
  const plan: Plan = {
    id: 'p1', name: 'Laundry A', category: 'Laundry', businessType: 'laundry', location: 'Semarang', status: 'draft', step: 6, locationConfirmed: true,
    sales: { price: 35_000, customersLow: 15, customersHigh: 30, days: 28, source: 'lokasi', rampMonths: 5 },
    costs, capital: defaultCapital(costs),
  };
  it('builds a valid engine input and a summary with no invented fields', () => {
    const built = buildFinanceInput(plan);
    expect(built.errors).toEqual([]);
    expect(built.input?.seed).toBe(seedFor('p1'));
    const a = analyse(built.input!);
    const s = toSummary(plan, built.input!, a);
    expect(s.categoryLabel).toBe('Laundry');
    expect(s.hasLocationData).toBe(false);
    expect(s.stress).toHaveLength(3);
  });
  it('reports what is missing', () => {
    const built = buildFinanceInput({ ...plan, costs: undefined });
    expect(built.input).toBeNull();
    expect(built.errors.join(' ')).toMatch(/biaya/);
  });
});
