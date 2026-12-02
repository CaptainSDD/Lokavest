import { describe, expect, it } from 'vitest';
import { buildFinanceNarrative, explanationFacts, explanationIsSafe, fillExplanation, formatMoney, narrativeIsSafe, type FinanceSummary } from '../src/index.js';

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
    expect(out.summary).toContain('**Risiko uang habis 12%**');
    expect(out.nextSteps.every((step) => /\*\*.+?\*\*/.test(step))).toBe(true);
  });

  it('shows buyers as whole people, and calls them enough only when the whole figures agree', () => {
    const out = buildFinanceNarrative({ ...summary, medianCustomersPerDay: 14.4, breakEvenCustomersPerDay: 14.2 });
    expect(out.explanation).toContain('Pembelimu belum cukup');
    expect(out.explanation).toContain('**14 orang per hari**');
    expect(out.explanation).toContain('**15 orang per hari**');
    expect(out.summary).not.toMatch(/\d,\d+ pembeli/);
  });

  it('accepts the exact calculation, but not advice in a different order', () => {
    const out = buildFinanceNarrative(summary);
    expect(narrativeIsSafe(out, summary)).toBe(true);
    expect(narrativeIsSafe({ ...out, generatedBy: 'ai' }, summary)).toBe(true);
    expect(narrativeIsSafe({ ...out, risks: [...out.risks].reverse(), generatedBy: 'ai' }, summary)).toBe(false);
    expect(narrativeIsSafe({ ...out, nextSteps: [...out.nextSteps].reverse(), generatedBy: 'ai' }, summary)).toBe(false);
  });

  it('rejects signed values or metrics that were reassigned, even with existing numbers', () => {
    const data = { ...summary, roiPct: -15, cashOutPct: 20, paybackModerate: 6 };
    const out = buildFinanceNarrative(data);
    expect(narrativeIsSafe({ ...out, summary: 'ROI positif 15%, peluang kas negatif 6%.' }, data)).toBe(false);
    expect(narrativeIsSafe({ ...out, risks: [...out.risks, 'Pasti untung.'] }, data)).toBe(false);
  });
});

describe('explanation', () => {
  const facts = explanationFacts(summary);
  const raw = 'Perkiraan {pembeli_perkiraan} sudah lewat batas paling sedikit {pembeli_minimal}, jadi **usaha mulai untung**. Biasanya usaha {balik_modal_biasa}, dan risiko uang habis {risiko_uang_habis}. Ini perkiraan, belum pasti terjadi.';

  it('builds a template explanation from the same facts, numbers included', () => {
    const { explanation } = buildFinanceNarrative(summary);
    expect(explanation).toContain('**22 orang per hari**');
    expect(explanation).toContain('**15 orang per hari**');
    expect(explanation).toContain('bulan ke-11');
    expect(explanation).toContain('Penjualan turun 30%');
    expect(explanation).not.toMatch(/batas minimal|asumsi|simulasi|uji tekanan/i);
    expect(explanationIsSafe(explanation, summary)).toBe(true);
  });

  it('fills the markers a model writes from the calculated facts', () => {
    const out = fillExplanation(raw, facts);
    expect(out).toContain('22 orang per hari sudah lewat batas paling sedikit 15 orang per hari');
    expect(out).toContain('balik modal pada bulan ke-11');
    expect(out).toContain('risiko uang habis 12%');
    expect(explanationIsSafe(out!, summary)).toBe(true);
  });

  it('only offers location and installment facts when they exist', () => {
    expect(facts).toHaveProperty('skor_lokasi', '72 dari 100');
    expect(facts).not.toHaveProperty('cicilan_per_bulan');
    const bare = explanationFacts({ ...summary, hasLocationData: false, monthlyInstallment: 700_000 });
    expect(bare).not.toHaveProperty('skor_lokasi');
    expect(bare).toHaveProperty('cicilan_per_bulan', 'Rp700 ribu');
  });

  it.each([
    ['a digit the model wrote itself', 'Usaha balik modal di bulan ke-9 dan risiko uang habis {risiko_uang_habis}, jadi tetap hati-hati ya.'],
    ['a marker that is not in the facts', 'Biaya sewa {sewa_bulanan} cukup besar, jadi usaha perlu {pembeli_minimal} supaya tidak rugi.'],
    ['a promise of certainty', 'Usaha ini pasti untung karena perkiraan {pembeli_perkiraan} melewati batas minimal {pembeli_minimal}.'],
    ['markdown other than bold', '# Hasil: usaha {balik_modal_biasa} dan perkiraan {pembeli_perkiraan} sudah di atas batas minimal.'],
    ['text that is too short', 'Aman {roi}.'],
    ['too many sentences', 'Satu dua tiga empat. Lima enam tujuh delapan. Sembilan sepuluh sebelas. Dua belas tiga belas. Empat belas lima belas. Enam belas tujuh belas. Delapan belas sembilan belas {roi}.'],
    ['finance jargon', 'Perkiraan {pembeli_perkiraan} sudah melewati titik impas {pembeli_minimal}, jadi usaha mulai untung.'],
  ])('rejects %s', (_label, text) => {
    expect(fillExplanation(text, facts)).toBeNull();
  });

  it('allows an honest hedge such as "belum pasti"', () => {
    expect(fillExplanation('Hasilnya belum pasti, tetapi perkiraan {pembeli_perkiraan} melewati batas minimal {pembeli_minimal}.', facts)).not.toBeNull();
  });

  it('rejects an AI explanation that mentions a number the calculation did not produce', () => {
    const base = buildFinanceNarrative(summary);
    expect(narrativeIsSafe({ ...base, generatedBy: 'ai', explanation: 'Risiko uang habis hanya 5%, jadi usaha ini aman untuk dijalankan nanti.' }, summary)).toBe(false);
    expect(narrativeIsSafe({ ...base, generatedBy: 'ai', explanation: 'Risiko uang habis 12%, jadi tetap siapkan uang cadangan sebelum buka.' }, summary)).toBe(true);
  });

  it('keeps the template explanation exact when the text is labelled template', () => {
    const base = buildFinanceNarrative(summary);
    expect(narrativeIsSafe({ ...base, explanation: 'Risiko uang habis 12%, jadi tetap siapkan uang cadangan sebelum buka.' }, summary)).toBe(false);
  });
});
