import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildFinanceNarrative, type FinanceSummary } from '@framing/scoring';
import { expect, it } from 'vitest';
import NarrativePanel from './NarrativePanel';

const summary: FinanceSummary = {
  categoryLabel: 'Laundry', horizonMonths: 18, hasLocationData: false,
  initialInvestment: 46_500_000, openingCash: 3_500_000, monthlyInstallment: 0,
  breakEvenCustomersPerDay: 14.2, medianCustomersPerDay: 22,
  paybackConservative: 16, paybackModerate: 11, paybackOptimistic: 8, cashOutPct: 12,
  roiPct: 35.5, profitMarginPct: 18, marginOfSafetyPct: null,
  endCashP10: 5_000_000, endCashP50: 42_000_000, endCashP90: 80_000_000, stress: [],
};
const state = (narrative: ReturnType<typeof buildFinanceNarrative>, extra = {}) => ({ narrative, loading: false, error: false, retry: () => undefined, ...extra });

const h = (value: ReturnType<typeof state>) => createElement(NarrativePanel, { state: value });

it('puts the explanation first, with key phrases bold and no raw markers', () => {
  const html = renderToStaticMarkup(h(state(buildFinanceNarrative(summary))));
  expect(html.indexOf('Penjelasan untukmu')).toBeLessThan(html.indexOf('Yang perlu kamu lakukan'));
  expect(html).toContain('class="fnarr-explain"');
  expect(html).toContain('<strong class="fnarr-key">');
  expect(html).not.toContain('**');
  expect(html).not.toContain('{');
  expect(html).toContain('disusun otomatis');
});

it('says the explanation was written by AI only when it was, and offers a retry on failure', () => {
  const base = buildFinanceNarrative(summary);
  const ai = renderToStaticMarkup(h(state({ ...base, generatedBy: 'ai' })));
  expect(ai).toContain('Penjelasan ditulis asisten AI');
  const failed = renderToStaticMarkup(h(state(base, { error: true })));
  expect(failed).toContain('Penjelasan AI belum tersedia');
  expect(failed).toContain('Coba lagi');
  expect(renderToStaticMarkup(h(state(base, { loading: true })))).toContain('Menyusun penjelasan');
});
