import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildFinanceNarrative, narrativeIsSafe, type FinanceNarrative, type FinanceSummary } from '@framing/scoring';
import type { Env } from '../config/env';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

interface GroqResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() !== '' ? v.trim().slice(0, 600) : undefined);
const list = (v: unknown): string[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const items = v.map(text).filter((x): x is string => x !== undefined).slice(0, 5);
  return items.length > 0 ? items : undefined;
};

/**
 * Explains a finished simulation. The engine owns every number: model output
 * is used only if it mentions no number outside the summary and promises no
 * profit; otherwise the deterministic template answers instead.
 */
@Injectable()
export class FinanceNarrativeService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  async explain(summary: FinanceSummary): Promise<FinanceNarrative> {
    const fallback = buildFinanceNarrative(summary);
    const apiKey = this.config.get('GROQ_API_KEY', { infer: true });
    if (apiKey === undefined) return fallback;
    try {
      return (await this.complete(apiKey, summary)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  private async complete(apiKey: string, summary: FinanceSummary): Promise<FinanceNarrative | null> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.get('GROQ_TIMEOUT_MS', { infer: true }));
    try {
      const response = await fetch(GROQ_URL, {
        method: 'POST',
        signal: controller.signal,
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.config.get('GROQ_MODEL', { infer: true }),
          temperature: 0.2,
          max_tokens: 700,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: [
                'Kamu menjelaskan hasil simulasi kelayakan usaha kecil di Semarang kepada calon pemilik usaha.',
                'Semua angka sudah dihitung sistem. Hanya gunakan angka yang ada di data; jangan menghitung, membulatkan ulang, atau menambah angka baru.',
                'Jangan menjanjikan untung atau menyebut hasil pasti. Sebut bahwa ini skenario berdasarkan asumsi.',
                'Jika balik modal bernilai null, katakan tidak balik modal dalam rentang simulasi.',
                'Tulis Bahasa Indonesia sederhana, kalimat pendek (maksimal 20 kata), jelaskan istilah teknis.',
                'Kembalikan JSON valid dengan field: headline (string), summary (string), risks (array string), nextSteps (array string).',
              ].join(' '),
            },
            { role: 'user', content: JSON.stringify(summary) },
          ],
        }),
      });
      if (!response.ok) return null;
      const content = ((await response.json()) as GroqResponse).choices?.[0]?.message?.content;
      if (content === undefined) return null;
      const raw = JSON.parse(content) as Record<string, unknown>;
      const headline = text(raw['headline']);
      const summaryText = text(raw['summary']);
      const risks = list(raw['risks']);
      const nextSteps = list(raw['nextSteps']);
      if (!headline || !summaryText || !risks || !nextSteps) return null;
      const narrative = { headline, summary: summaryText, risks, nextSteps };
      return narrativeIsSafe(narrative, summary) ? { ...narrative, generatedBy: 'ai' } : null;
    } finally {
      clearTimeout(timeout);
    }
  }
}
