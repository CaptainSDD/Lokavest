import { describe, expect, it } from 'vitest';
import { buildFinanceNarrative, formatMoney, narrativeIsSafe, type FinanceSummary } from '../src/index.js';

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
  it('formats investment amounts in Indonesian', () => {
    expect(formatMoney(46_500_000)).toBe('Rp46,5 juta');
    expect(formatMoney(-1_200_000)).toBe('\u2212Rp1,2 juta');
  });

  it('marks the key phrase of each sentence for underlining', () => {
    const out = buildFinanceNarrative(summary);
    expect(out.summary).toContain('**Peluang kas habis 12%**');
    expect(out.nextSteps.every((step) => /\*\*.+?\*\*/.test(step))).toBe(true);
  });

  it('accepts the exact calculation and reordered advice', () => {
    const out = buildFinanceNarrative(summary);
    expect(narrativeIsSafe(out, summary)).toBe(true);
    expect(narrativeIsSafe({ ...out, risks: [...out.risks].reverse(), generatedBy: 'ai' }, summary)).toBe(true);
  });

  it('rejects signed values or metrics that were reassigned, even with existing numbers', () => {
    const data = { ...summary, roiPct: -15, cashOutPct: 20, paybackModerate: 6 };
    const out = buildFinanceNarrative(data);
    expect(narrativeIsSafe({ ...out, summary: 'ROI positif 15%, peluang kas negatif 6%.' }, data)).toBe(false);
    expect(narrativeIsSafe({ ...out, risks: [...out.risks, 'Pasti untung.'] }, data)).toBe(false);
  });
});
