import { describe, expect, it } from 'vitest';
import {
  marginOfSafety,
  profitMargin,
  roi,
  runMetrics,
  runSimulation,
  spread,
  stressTests,
  type FinanceInput,
} from '../src/index.js';

// Reference cases: each expected value is worked out by hand (spreadsheet style).
describe('ROI / Profit Margin / Margin of Safety — hand-checked reference cases', () => {
  it('1. ROI: 30,000,000 profit on 100,000,000 invested = 30%', () => {
    expect(roi(30_000_000, 100_000_000)).toBeCloseTo(0.3, 12);
  });

  it('2. ROI: a loss of 20,000,000 on 80,000,000 = -25%', () => {
    expect(roi(-20_000_000, 80_000_000)).toBeCloseTo(-0.25, 12);
  });

  it('3. Profit Margin: 15,000,000 on revenue 60,000,000 = 25%; a loss of 6,000,000 on 40,000,000 = -15%', () => {
    expect(profitMargin(15_000_000, 60_000_000)).toBeCloseTo(0.25, 12);
    expect(profitMargin(-6_000_000, 40_000_000)).toBeCloseTo(-0.15, 12);
  });

  it('4. Margin of Safety: sales 100M vs break-even 60M = 40%', () => {
    expect(marginOfSafety(100_000_000, 60_000_000)).toBeCloseTo(0.4, 12);
  });

  it('5. Margin of Safety: sales 50M below break-even 80M = -60% (negative, not hidden)', () => {
    expect(marginOfSafety(50_000_000, 80_000_000)).toBeCloseTo(-0.6, 12);
  });

  it('6. Worked business: 50 customers x Rp20,000 x 25 days, COGS 40%, fixed Rp5M, invest Rp30M, 12 months', () => {
    // revenue/month 25,000,000; gross profit 15,000,000; operating 10,000,000.
    // 12 months: revenue 300M, profit 120M. ROI 120/30 = 4.0; margin 120/300 = 0.4.
    // break-even revenue 5,000,000 / 0.6 = 8,333,333.33; MoS (25M - 8.3333M)/25M = 2/3.
    const m = runMetrics({
      totalOperatingProfit: 120_000_000,
      totalRevenue: 300_000_000,
      initialInvestment: 30_000_000,
      projectedMonthlyRevenue: 25_000_000,
      breakEvenMonthlyRevenue: 5_000_000 / 0.6,
    });
    expect(m.roi).toBeCloseTo(4, 12);
    expect(m.profitMargin).toBeCloseTo(0.4, 12);
    expect(m.marginOfSafety).toBeCloseTo(2 / 3, 12);
  });

  it('7. Spread over 11 runs valued 0..10: P10 = 1, P50 = 5, P90 = 9', () => {
    const s = spread([5, 0, 10, 1, 9, 2, 8, 3, 7, 4, 6]);
    expect(s.p10).toBeCloseTo(1, 12);
    expect(s.p50).toBeCloseTo(5, 12);
    expect(s.p90).toBeCloseTo(9, 12);
    expect(s.computableShare).toBe(1);
  });
});

describe('not-computable handling', () => {
  it('returns null, never 0, for zero denominators', () => {
    expect(roi(10, 0)).toBeNull();
    expect(roi(10, -5)).toBeNull();
    expect(profitMargin(10, 0)).toBeNull();
    expect(marginOfSafety(0, 10)).toBeNull();
  });

  it('returns null for NaN and Infinity', () => {
    expect(roi(NaN, 100)).toBeNull();
    expect(roi(Infinity, 100)).toBeNull();
    expect(profitMargin(10, NaN)).toBeNull();
    expect(marginOfSafety(100, Infinity)).toBeNull(); // no break-even reachable
    expect(marginOfSafety(NaN, 10)).toBeNull();
  });

  it('spread skips non-computable runs and reports the share', () => {
    const s = spread([null, 1, 2, 3, NaN]);
    expect(s.p50).toBe(2);
    expect(s.computableShare).toBeCloseTo(0.6, 12);
    const none = spread([null, null]);
    expect(none).toEqual({ p10: null, p50: null, p90: null, computableShare: 0 });
    expect(spread([]).p50).toBeNull();
  });
});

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
  horizonMonths: 12,
  runs: 400,
  seed: 11,
};

describe('metrics inside runSimulation', () => {
  it('is deterministic for the same input and seed', () => {
    expect(runSimulation(base).metrics).toEqual(runSimulation(base).metrics);
  });

  it('is ordered P10 <= P50 <= P90 and close to the hand estimate without ramp-up', () => {
    const { roi: r, profitMargin: pm, marginOfSafety: mos } = runSimulation(base).metrics;
    for (const s of [r, pm, mos]) {
      expect(s.computableShare).toBe(1);
      expect(s.p10 as number).toBeLessThanOrEqual(s.p50 as number);
      expect(s.p50 as number).toBeLessThanOrEqual(s.p90 as number);
    }
    // Mid case: 50/day -> operating 10M/month, 120M over 12 months, ROI 4.0, margin 0.4, MoS 2/3 (within noise).
    expect(r.p50 as number).toBeGreaterThan(3.4);
    expect(r.p50 as number).toBeLessThan(4.6);
    expect(pm.p50 as number).toBeGreaterThan(0.35);
    expect(pm.p50 as number).toBeLessThan(0.45);
    expect(mos.p50 as number).toBeGreaterThan(0.6);
    expect(mos.p50 as number).toBeLessThan(0.73);
  });

  it('gives negative Margin of Safety when sales sit below break-even', () => {
    const m = runSimulation({ ...base, customersLow: 5, customersHigh: 8, runs: 200 }).metrics;
    expect(m.marginOfSafety.p50 as number).toBeLessThan(0);
    expect(m.roi.p50 as number).toBeLessThan(0);
  });

  it('reports no metrics instead of 0 when there is no revenue', () => {
    const m = runSimulation({ ...base, customersLow: 0, customersHigh: 0, runs: 50 }).metrics;
    expect(m.profitMargin.p50).toBeNull();
    expect(m.marginOfSafety.p50).toBeNull();
    expect(m.roi.p50).not.toBeNull(); // investment is positive, loss is a real ROI
  });

  it('ROI is not computable when there is no initial investment', () => {
    const m = runSimulation({ ...base, initialInvestment: 0, runs: 50 }).metrics;
    expect(m.roi.p50).toBeNull();
  });

  it('stress presets carry their own metrics, with the shock making the sales case worse', () => {
    const baseline = runSimulation(base).metrics;
    const sales = stressTests(base).find((s) => s.id.includes('sales') || s.id.includes('penjualan'));
    expect(sales).toBeDefined();
    expect((sales?.result.metrics.roi.p50 as number)).toBeLessThan(baseline.roi.p50 as number);
  });
});
