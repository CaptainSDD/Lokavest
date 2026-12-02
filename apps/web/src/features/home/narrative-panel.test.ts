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

const h = (value: ReturnType<typeof state>) => createElement(NarrativePanel, { state: value, summary });

it('puts the explanation first, as questions with whole buyers and every term explained', () => {
  const html = renderToStaticMarkup(h(state(buildFinanceNarrative(summary))));
  expect(html.indexOf('Apa artinya hasil ini')).toBeLessThan(html.indexOf('Yang perlu kamu lakukan'));
  // Without stress results there are three topics, and each one explains its term.
  expect(html.match(/class="fnarr-topic /g)).toHaveLength(3);
  expect(html.match(/class="fnarr-term"/g)).toHaveLength(3);
  // A fact is said once: this month is in the answer and is not repeated in the story below it.
  expect(html.match(/bulan ke-11/g)).toHaveLength(2);
  // The verdict is written out on every topic, not carried by colour alone.
  expect(html.match(/class="fnarr-verdict">(Mencukupi|Sesuai target|Rendah|Sedang|Tinggi)</g)).toHaveLength(3);
  expect(html).toContain('perkiraan 22 pelanggan per hari');
  expect(html).toContain('minimum 15 pelanggan per hari');
  expect(html).not.toMatch(/titik impas|asumsi|uji tekanan|14,2/i);
  expect(html).not.toContain('**');
  expect(html).not.toContain('{');
  expect(html).not.toContain('Rangkuman dari asisten AI');
  expect(html).toContain('disusun otomatis');
});

it('adds the worst problem as its own topic when a stress result exists', () => {
  const stressed = { ...summary, stress: [{ label: 'Penjualan turun 30%', paybackModerate: null, cashOutPct: 61 }] };
  const html = renderToStaticMarkup(createElement(NarrativePanel, { state: state(buildFinanceNarrative(stressed)), summary: stressed }));
  expect(html.match(/class="fnarr-topic /g)).toHaveLength(4);
  expect(html).toContain('<strong>61%</strong>');
  // The worst problem and the cash risk are told by the cards, so the advice does not list them again.
  expect(html).not.toContain('risiko uang habis jadi');
  expect(html).not.toContain('Siapkan uang cadangan.');
  expect(html).not.toContain('Hati-hati dengan ini');
  // A risk no card mentions is still shown.
  expect(html).toContain('Jumlah pembeli belum dicek');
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
