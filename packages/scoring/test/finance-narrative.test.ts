import { describe, expect, it } from 'vitest';
import { buildFinanceNarrative, extractNumbers, formatMoney, narrativeIsSafe, narrativeNumbersAreGrounded, type FinanceSummary } from '../src/index.js';

const summary: FinanceSummary = {
  categoryLabel: 'Laundry', horizonMonths: 18, hasLocationData: true, locationScore: 72.4, confidence: 81,
  initialInvestment: 46_500_000, openingCash: 3_500_000, monthlyInstallment: 0,
  breakEvenCustomersPerDay: 14.2, medianCustomersPerDay: 22,
  paybackConservative: 16, paybackModerate: 11, paybackOptimistic: 8, cashOutPct: 12,
  roiPct: 35.5, profitMarginPct: 18, marginOfSafetyPct: null,
  endCashP10: 5_000_000, endCashP50: 42_000_000, endCashP90: 80_000_000,
  stress: [{ label: 'Penjualan turun 30%', paybackModerate: null, cashOutPct: 61 }],
};

describe('finance narrative', () => {
  it('formats money in Indonesian units', () => {
    expect(formatMoney(46_500_000)).toBe('Rp46,5 juta');
    expect(formatMoney(1_200_000_000)).toBe('Rp1,2 miliar');
    expect(formatMoney(850_000)).toBe('Rp850 ribu');
  });
  it('normalises numbers', () => {
    expect(extractNumbers('Rp1.200.000 dan 12% serta 1,5 juta')).toEqual(['1200000', '12', '1.5']);
  });
  it('template mentions only grounded numbers and names the missing payback explicitly', () => {
    const n = buildFinanceNarrative(summary);
    expect(narrativeIsSafe(n, summary)).toBe(true);
    const unreached = buildFinanceNarrative({ ...summary, paybackModerate: null, paybackConservative: null });
    expect(unreached.headline).toContain('belum balik modal dalam 18 bulan');
  });
  it('accepts a model text that reuses facts and rejects an invented number', () => {
    expect(narrativeNumbersAreGrounded('Peluang kas habis 12% dan investasi Rp46,5 juta.', summary)).toBe(true);
    expect(narrativeNumbersAreGrounded('Peluang kas habis 7%.', summary)).toBe(false);
    expect(narrativeNumbersAreGrounded('Balik modal dalam 9 bulan.', summary)).toBe(false);
  });
  it('explains ROI, Profit Margin and Margin of Safety, showing null as "tidak tersedia"', () => {
    const { summary: text } = buildFinanceNarrative(summary);
    expect(text).toContain('ROI (laba operasi dibanding investasi) 35,5%');
    expect(text).toContain('Profit Margin (bagian omzet yang jadi laba operasi) 18%');
    expect(text).toContain('seberapa jauh penjualan boleh turun sebelum impas) tidak tersedia');
    expect(text).not.toContain('0%.');
  });
  it('only allows the supplied ROI, Profit Margin and Margin of Safety numbers', () => {
    expect(narrativeNumbersAreGrounded('ROI 35,5% dan margin 18%.', summary)).toBe(true);
    expect(narrativeNumbersAreGrounded('ROI 77%.', summary)).toBe(false);
    expect(narrativeNumbersAreGrounded('Margin of Safety 25%.', summary)).toBe(false);
    const withMos = { ...summary, marginOfSafetyPct: 25 };
    expect(narrativeNumbersAreGrounded('Margin of Safety 25%.', withMos)).toBe(true);
    expect(narrativeIsSafe(buildFinanceNarrative({ ...withMos, roiPct: -12.5 }), { ...withMos, roiPct: -12.5 })).toBe(true);
  });
  it('rejects promises of profit', () => {
    const n = { ...buildFinanceNarrative(summary), headline: 'Usaha ini pasti untung' };
    expect(narrativeIsSafe(n, summary)).toBe(false);
  });
});
