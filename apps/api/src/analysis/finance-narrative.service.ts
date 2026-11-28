import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildFinanceNarrative, type FinanceNarrative, type FinanceSummary } from '@framing/scoring';
import { z } from 'zod';
import type { Env } from '../config/env';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

const rankingSchema = z.object({
  risks: z.array(z.number().int().nonnegative()).max(5),
  nextSteps: z.array(z.number().int().nonnegative()).max(3),
}).strict();

function reorder(items: string[], order: number[]): string[] | null {
  if (order.length !== items.length || new Set(order).size !== items.length || order.some((index) => index >= items.length)) return null;
  return order.map((index) => items[index]!);
}

@Injectable()
export class FinanceNarrativeService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  async explain(summary: FinanceSummary): Promise<FinanceNarrative> {
    const fallback = buildFinanceNarrative(summary);
    const apiKey = this.config.get('GROQ_API_KEY', { infer: true });
    if (apiKey === undefined) return fallback;

    try {
      const response = await fetch(GROQ_URL, {
        method: 'POST',
        signal: AbortSignal.timeout(this.config.get('GROQ_TIMEOUT_MS', { infer: true })),
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.config.get('GROQ_MODEL', { infer: true }),
          temperature: 0,
          max_tokens: 100,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: 'Urutkan risiko dan langkah dari paling relevan bagi calon pemilik usaha. Kembalikan JSON berisi risks dan nextSteps. Setiap nilai adalah daftar indeks, mulai dari nol. Gunakan setiap indeks tepat sekali.',
            },
            { role: 'user', content: JSON.stringify({ summary, risks: fallback.risks, nextSteps: fallback.nextSteps }) },
          ],
        }),
      });
      if (!response.ok) return fallback;
      const body = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
      const content = body.choices?.[0]?.message?.content;
      if (!content) return fallback;

      const parsed = rankingSchema.safeParse(JSON.parse(content));
      if (!parsed.success) return fallback;
      const risks = reorder(fallback.risks, parsed.data.risks);
      const nextSteps = reorder(fallback.nextSteps, parsed.data.nextSteps);
      return risks && nextSteps ? { ...fallback, risks, nextSteps, generatedBy: 'ai' } : fallback;
    } catch {
      return fallback;
    }
  }
}
