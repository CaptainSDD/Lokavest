import { ConfigService } from '@nestjs/config';
import type { FinanceSummary } from '@framing/scoring';
import { financeNarrativeRequestSchema } from '../src/analysis/schemas';
import { FinanceNarrativeService } from '../src/analysis/finance-narrative.service';
import type { Env } from '../src/config/env';

const summary: FinanceSummary = {
  categoryLabel: 'Laundry', horizonMonths: 18, hasLocationData: true, locationScore: 72, confidence: 81,
  initialInvestment: 46_500_000, openingCash: 3_500_000, monthlyInstallment: 0,
  breakEvenCustomersPerDay: 14.2, medianCustomersPerDay: 22,
  paybackConservative: 16, paybackModerate: 11, paybackOptimistic: 8, cashOutPct: 12,
  roiPct: 35.5, profitMarginPct: 18, marginOfSafetyPct: null,
  endCashP10: 5_000_000, endCashP50: 42_000_000, endCashP90: 80_000_000,
  stress: [{ label: 'Penjualan turun 30%', paybackModerate: null, cashOutPct: 61 }],
};

function service(apiKey?: string) {
  const values: Partial<Env> = { GROQ_TIMEOUT_MS: 1000, GROQ_MODEL: 'test', ...(apiKey ? { GROQ_API_KEY: apiKey } : {}) };
  return new FinanceNarrativeService({ get: (k: keyof Env) => values[k] } as unknown as ConfigService<Env, true>);
}
const groq = (content: unknown) =>
  jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(content) } }] }) } as Response);

afterEach(() => jest.restoreAllMocks());

describe('FinanceNarrativeService', () => {
  it('uses the template without a Groq key', async () => {
    const spy = jest.spyOn(global, 'fetch');
    expect((await service().explain(summary)).generatedBy).toBe('template');
    expect(spy).not.toHaveBeenCalled();
  });

  it('lets the model write the explanation while every number comes from the calculation', async () => {
    groq({ explanation: 'Perkiraan {pembeli_perkiraan} sudah di atas batas paling sedikit {pembeli_minimal}, jadi **usaha mulai untung**. Biasanya usaha {balik_modal_biasa}, dengan risiko uang habis {risiko_uang_habis}. Ini perkiraan, belum pasti terjadi.' });
    const base = await service().explain(summary);
    const out = await service('k').explain(summary);
    expect(out.generatedBy).toBe('ai');
    expect(out.explanation).toContain('22 orang per hari sudah di atas batas paling sedikit 15 orang per hari');
    expect(out.explanation).toContain('balik modal pada bulan ke-11');
    expect(out.explanation).toContain('risiko uang habis 12%');
    // Headline, summary and advice are untouched and keep their order.
    expect({ ...out, explanation: base.explanation, generatedBy: 'template' }).toEqual(base);
  });

  it('sends only numbers, the category label and flags, never free text from the user', async () => {
    const spy = groq({ explanation: 'x' });
    await service('k').explain(summary);
    const body = JSON.parse((spy.mock.calls[0]![1] as RequestInit).body as string);
    const user = JSON.parse(body.messages[1].content);
    expect(Object.keys(user).sort()).toEqual(['bendera', 'fakta', 'kategori']);
    expect(user.fakta.risiko_uang_habis).toBe('12%');
  });

  it.each([
    ['digits written by the model', { explanation: 'Usaha balik modal di bulan ke-9 dan risiko uang habis {risiko_uang_habis}, jadi tetap hati-hati.' }],
    ['unknown markers', { explanation: 'Sewa {sewa_bulanan} besar, jadi usaha perlu {pembeli_minimal} supaya tidak rugi di bulan awal.' }],
    ['a promise of certainty', { explanation: 'Usaha ini pasti untung karena perkiraan {pembeli_perkiraan} lewat batas paling sedikit {pembeli_minimal}.' }],
    ['the old ranking shape', { risks: [1, 0], nextSteps: [2, 0, 1] }],
    ['an empty explanation', { explanation: '' }],
  ])('uses the template if Groq returns %s', async (_label, content) => {
    groq(content);
    const out = await service('k').explain(summary);
    expect(out).toEqual(await service().explain(summary));
    expect(out.generatedBy).toBe('template');
  });

  it('uses the template on failed requests', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('down'));
    expect((await service('k').explain(summary)).generatedBy).toBe('template');
  });
});


it('accepts canonical category and preset IDs only', () => {
  const { categoryLabel: _category, stress: _stress, ...numeric } = summary;
  const payload = { ...numeric, businessType: 'laundry', stress: [{ id: 'sales-30', paybackModerate: null, cashOutPct: 61 }] };
  expect(financeNarrativeRequestSchema.parse(payload)).toMatchObject({ categoryLabel: 'Laundry', stress: [{ label: 'Penjualan turun 30%' }] });
  expect(financeNarrativeRequestSchema.safeParse({ ...payload, businessType: 'Budi, Jl Melati' }).success).toBe(false);
  expect(financeNarrativeRequestSchema.safeParse({ ...payload, stress: [{ ...payload.stress[0], label: 'Bebas menulis' }] }).success).toBe(false);
});
