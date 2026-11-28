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

  it('lets the model rank advice while all text and numbers come from the template', async () => {
    groq({ risks: [1, 0], nextSteps: [2, 0, 1] });
    const base = await service().explain(summary);
    const ranked = await service('k').explain(summary);
    expect(ranked).toEqual({
      ...base, generatedBy: 'ai', risks: [base.risks[1], base.risks[0]], nextSteps: [base.nextSteps[2], base.nextSteps[0], base.nextSteps[1]],
    });
  });

  it.each([
    { summary: 'ROI positif 35,5%, peluang kas negatif 11%.' },
    { risks: [0, 0], nextSteps: [0, 1, 2] },
    { risks: [0, 9], nextSteps: [0, 1, 2] },
    { risks: [0], nextSteps: [0, 1, 2] },
  ])('uses the template if Groq returns an invalid ranking', async (ranking) => {
    groq(ranking);
    expect((await service('k').explain(summary)).generatedBy).toBe('template');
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
