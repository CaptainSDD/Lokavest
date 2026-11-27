import { ConfigService } from '@nestjs/config';
import type { FinanceSummary } from '@framing/scoring';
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

  it('accepts a model text that only uses known numbers', async () => {
    groq({ headline: 'Balik modal di bulan ke-11', summary: 'Peluang kas habis 12%.', risks: ['Kas negatif 12%.'], nextSteps: ['Cek harga sewa.'] });
    expect((await service('k').explain(summary)).generatedBy).toBe('ai');
  });

  it('falls back when the model invents a number', async () => {
    groq({ headline: 'Balik modal di bulan ke-9', summary: 'Aman.', risks: ['Rendah.'], nextSteps: ['Lanjut.'] });
    const out = await service('k').explain(summary);
    expect(out.generatedBy).toBe('template');
    expect(out.summary).toContain('Peluang kas habis 12%');
  });

  it('accepts ROI from the summary but rejects a made-up ROI', async () => {
    groq({ headline: 'ROI 35,5%', summary: 'Profit Margin 18%.', risks: ['Kas negatif 12%.'], nextSteps: ['Cek sewa.'] });
    expect((await service('k').explain(summary)).generatedBy).toBe('ai');
    groq({ headline: 'ROI 77%', summary: 'Ok.', risks: ['Rendah.'], nextSteps: ['Lanjut.'] });
    expect((await service('k').explain(summary)).generatedBy).toBe('template');
  });

  it('falls back on a promise of profit, a malformed body, or a failed request', async () => {
    groq({ headline: 'Pasti untung', summary: 'ok', risks: ['x'], nextSteps: ['y'] });
    expect((await service('k').explain(summary)).generatedBy).toBe('template');
    groq({ headline: 1 });
    expect((await service('k').explain(summary)).generatedBy).toBe('template');
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('down'));
    expect((await service('k').explain(summary)).generatedBy).toBe('template');
  });
});
