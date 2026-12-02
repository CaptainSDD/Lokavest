import { describe, expect, it } from 'vitest';
import {
  CATEGORY_TEMPLATES,
  breakEvenCustomers,
  deterministicPayback,
  estimateCustomers,
  monthlyInstallment,
  runSimulation,
  sensitivity,
  stressTests,
  totalInterest,
  validateFinanceInput,
  type BusinessType,
  type FinanceInput,
} from '../src/index.js';

const base: FinanceInput = {
  customersLow: 40,
  customersHigh: 60,
  price: 20_000,
  cogsRate: 0.4,
  daysPerMonth: 25,
  fixedMonthly: 5_000_000,
  initialInvestment: 30_000_000,
  equity: 40_000_000,
  loanPrincipal: 0,
  annualRatePct: 0,
  tenorMonths: 0,
  rampMonths: 0,
  horizonMonths: 24,
  runs: 500,
  seed: 7,
};

describe('loan', () => {
  it('matches a hand-computed annuity', () => {
    // 12,000,000 at 12%/yr over 12 months: 1,066,185.50 (standard annuity table).
    expect(monthlyInstallment(12_000_000, 12, 12)).toBeCloseTo(1_066_185.5, 1);
    expect(totalInterest(12_000_000, 12, 12)).toBeCloseTo(12 * 1_066_185.5 - 12_000_000, 0);
  });
  it('is straight-line at 0% and zero without a loan', () => {
    expect(monthlyInstallment(12_000_000, 0, 12)).toBe(1_000_000);
    expect(monthlyInstallment(0, 12, 12)).toBe(0);
  });
});

describe('break-even', () => {
  it('equals (fixed + instalment) / margin per customer-day', () => {
    // margin = 20,000 × 0.6 × 25 = 300,000 per daily customer per month; 5,000,000 / 300,000
    expect(breakEvenCustomers(base, 0)).toBeCloseTo(16.667, 3);
    expect(breakEvenCustomers(base, 600_000)).toBeCloseTo(18.667, 3);
  });
});

describe('deterministic payback — hand check', () => {
  it('pays back in month 3 for the base case', () => {
    // 50 customers × 25 days × 20,000 = 25,000,000 revenue; ×0.6 = 15,000,000; −5,000,000 = 10,000,000/month
    // 30,000,000 investment → month 3.
    expect(deterministicPayback(base)).toBe(3);
  });
  it('is null when never recovered', () => {
    expect(deterministicPayback({ ...base, fixedMonthly: 15_000_000 })).toBeNull();
  });
});

describe('Monte Carlo', () => {
  it('is reproducible for the same seed and differs for another', () => {
    const a = runSimulation(base);
    const b = runSimulation(base);
    expect(b).toEqual(a);
    expect(runSimulation({ ...base, seed: 8 }).months[5]?.p50).not.toBe(a.months[5]?.p50);
  });
  it('orders P10 ≤ P50 ≤ P90 every month and covers the horizon', () => {
    const r = runSimulation({ ...base, horizonMonths: 12 });
    expect(r.months).toHaveLength(12);
    for (const m of r.months) {
      expect(m.p10).toBeLessThanOrEqual(m.p50);
      expect(m.p50).toBeLessThanOrEqual(m.p90);
    }
  });
  it('lands near the deterministic path for a tight band', () => {
    const tight = { ...base, customersLow: 50, customersHigh: 50, runs: 1000 };
    const r = runSimulation(tight);
    // opening 10,000,000 + 10,000,000 × 12 months
    expect(r.months[11]?.p50).toBeGreaterThan(110_000_000);
    expect(r.months[11]?.p50).toBeLessThan(130_000_000);
    // Deterministic payback is exactly month 3; noise can tip the boundary to 4.
    expect([3, 4]).toContain(r.payback.moderate);
    expect(r.cashOutProbability).toBe(0);
  });
  it('reports a business that never pays back explicitly', () => {
    const r = runSimulation({ ...base, customersLow: 10, customersHigh: 15 });
    expect(r.payback.moderate).toBeNull();
    expect(r.paybackReachedProbability).toBe(0);
    expect(r.cashOutProbability).toBeGreaterThan(0.9);
  });
  it('charges loan instalments against cash, only within the tenor', () => {
    const loan = { ...base, equity: 10_000_000, loanPrincipal: 20_000_000, annualRatePct: 12, tenorMonths: 6, customersLow: 50, customersHigh: 50, runs: 400 };
    const noLoan = runSimulation({ ...loan, equity: 30_000_000, loanPrincipal: 0, tenorMonths: 0, annualRatePct: 0 });
    const r = runSimulation(loan);
    expect(r.monthlyInstallment).toBeGreaterThan(3_000_000);
    expect(r.months[11]!.p50).toBeLessThan(noLoan.months[11]!.p50);
    // After the tenor the gap stops widening: same operating flow both cases.
    const gap6 = noLoan.months[5]!.p50 - r.months[5]!.p50;
    const gap12 = noLoan.months[11]!.p50 - r.months[11]!.p50;
    expect(Math.abs(gap12 - gap6)).toBeLessThan(2_000_000);
  });
  it('slows sales during ramp-up', () => {
    const fast = runSimulation({ ...base, rampMonths: 0 });
    const slow = runSimulation({ ...base, rampMonths: 6 });
    expect(slow.months[2]!.p50).toBeLessThan(fast.months[2]!.p50);
  });
  it('runs 1,000 runs × 24 months within budget', () => {
    const t = performance.now();
    runSimulation({ ...base, runs: 1000 });
    expect(performance.now() - t).toBeLessThan(300);
  });
});

describe('estimateCustomers', () => {
  const sig = { demandFit: 70, saturationRatio: 0.5, confidence: 80 };
  it('never lowers the median as Demand Fit rises', () => {
    for (const type of Object.keys(CATEGORY_TEMPLATES) as BusinessType[]) {
      let prev = -1;
      for (let d = 0; d <= 100; d += 10) {
        const mid = estimateCustomers(type, { ...sig, demandFit: d }).mid;
        expect(mid).toBeGreaterThanOrEqual(prev);
        prev = mid;
      }
    }
  });
  it('cuts share and lengthens ramp-up under heavier competition', () => {
    const calm = estimateCustomers('food', { ...sig, saturationRatio: 0.2 });
    const crowded = estimateCustomers('food', { ...sig, saturationRatio: 2 });
    expect(crowded.mid).toBeLessThan(calm.mid);
    expect(crowded.rampMonths).toBeGreaterThanOrEqual(calm.rampMonths);
  });
  it('widens the band as confidence falls', () => {
    const sure = estimateCustomers('food', { ...sig, confidence: 95 });
    const unsure = estimateCustomers('food', { ...sig, confidence: 45 });
    expect(unsure.halfWidth).toBeGreaterThan(sure.halfWidth);
    expect(unsure.high - unsure.low).toBeGreaterThan(sure.high - sure.low);
  });
});

describe('stress and sensitivity', () => {
  it('"sales −30%" pays back later and raises cash-out probability', () => {
    const baseline = runSimulation(base);
    const sales = stressTests(base).find((s) => s.id === 'sales-30')!.result;
    expect(sales.payback.moderate ?? 99).toBeGreaterThanOrEqual(baseline.payback.moderate ?? 99);
    expect(sales.cashOutProbability).toBeGreaterThanOrEqual(baseline.cashOutProbability);
    expect(sales.months[23]!.p50).toBeLessThan(baseline.months[23]!.p50);
  });
  it('returns every preset and orders sensitivity by swing', () => {
    expect(stressTests(base).map((s) => s.id)).toEqual(['sales-30', 'fixed-20', 'ramp-3']);
    const bars = sensitivity(base);
    expect(bars).toHaveLength(4);
    for (let i = 1; i < bars.length; i++) expect(bars[i - 1]!.swing).toBeGreaterThanOrEqual(bars[i]!.swing);
  });
  it('keeps HPP per customer in Rupiah when the price bar moves the price', () => {
    // Price +20% with the same Rp8.000 HPP: the share falls from 40% to 33.3%.
    const better = runSimulation({ ...base, price: base.price * 1.2, cogsRate: base.cogsRate / 1.2 }).payback.moderate;
    const worse = runSimulation({ ...base, price: base.price * 0.8, cogsRate: base.cogsRate / 0.8 }).payback.moderate;
    const bar = sensitivity(base).find((b) => b.id === 'price')!;
    expect(bar.better).toBe(better);
    expect(bar.worse).toBe(worse);
  });
  it('moves price further than customers, since a higher price carries no extra HPP', () => {
    const bars = sensitivity({ ...base, fixedMonthly: 8_000_000 });
    const price = bars.find((b) => b.id === 'price')!;
    const sales = bars.find((b) => b.id === 'sales')!;
    expect(price.swing).toBeGreaterThan(sales.swing);
  });
});

describe('validation and templates', () => {
  it('passes a sound input and flags a capital shortfall', () => {
    expect(validateFinanceInput(base)).toEqual([]);
    expect(validateFinanceInput({ ...base, equity: 10_000_000 }).join(' ')).toMatch(/Modal kurang Rp20\.000\.000/);
  });
  it('labels every template cost item with a source', () => {
    for (const t of Object.values(CATEGORY_TEMPLATES)) {
      for (const item of [...t.investment, ...t.fixed]) {
        expect(['contoh', 'literatur']).toContain(item.source);
        if (item.source === 'literatur') expect(item.reference).toBeTruthy();
      }
    }
  });
});
