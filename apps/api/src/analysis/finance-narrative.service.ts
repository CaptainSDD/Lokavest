import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildFinanceNarrative, customerCounts, explanationFacts, fillExplanation, type FinanceNarrative, type FinanceSummary } from '@framing/scoring';
import { z } from 'zod';
import type { Env } from '../config/env';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

const explanationSchema = z.object({ explanation: z.string().min(1).max(2_000) }).strict();

const SYSTEM_PROMPT = [
  'Kamu menjelaskan hasil simulasi arus kas usaha kecil kepada calon pemilik usaha yang belum paham keuangan.',
  'Tulis 3 sampai 5 kalimat bahasa Indonesia sehari-hari, satu pokok bahasan per kalimat, sapa dengan "kamu".',
  'Dilarang memakai istilah keuangan atau teknis, termasuk: titik impas, break even, ROI, margin, arus kas, asumsi, simulasi, uji tekanan, likuiditas, profitabilitas. Katakan misalnya "paling sedikit pembeli supaya tidak rugi".',
  'Jelaskan APA ARTINYA hasil itu: apakah perkiraan pembeli sudah mencapai jumlah paling sedikit supaya tidak rugi, seberapa cepat modal kembali, seberapa besar bahaya uang habis, dan apa yang paling mengancam (pakai fakta uji_terberat bila ada).',
  'ATURAN KERAS: jangan menulis angka atau digit apa pun. Untuk menyebut angka, tulis penanda persis seperti di daftar "fakta", misalnya {risiko_uang_habis}. Hanya pakai kunci yang ada di daftar itu.',
  'Boleh menandai satu sampai tiga frasa penting dengan **tebal**. Jangan pakai format lain (judul, daftar, tanda kutip miring).',
  'Jangan menjanjikan hasil. Jangan bilang pasti untung atau pasti rugi. Ingatkan sekali bahwa ini hanya perkiraan dari isian.',
  'Ikuti bendera: bila "pembeliKurang" benar, jangan bilang pembeli sudah cukup; bila "berisiko" benar, jangan bilang aman; bila "balikModal" salah, jangan bilang modal kembali.',
  'Jawab hanya JSON: {"explanation": "..."}.',
].join(' ');

@Injectable()
export class FinanceNarrativeService {
  private readonly logger = new Logger(FinanceNarrativeService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  async explain(summary: FinanceSummary): Promise<FinanceNarrative> {
    const fallback = buildFinanceNarrative(summary);
    const facts = explanationFacts(summary);
    const apiKey = this.config.get('GROQ_API_KEY', { infer: true });
    if (apiKey === undefined) return fallback;

    const model = this.config.get('GROQ_MODEL', { infer: true });
    try {
      const response = await fetch(GROQ_URL, {
        method: 'POST',
        signal: AbortSignal.timeout(this.config.get('GROQ_TIMEOUT_MS', { infer: true })),
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          temperature: 0,
          // Model penalaran (gpt-oss) memakai token untuk berpikir; beri ruang dan batasi usahanya.
          max_tokens: model.startsWith('openai/gpt-oss') ? 900 : 350,
          ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            {
              role: 'user',
              content: JSON.stringify({
                kategori: summary.categoryLabel,
                bendera: {
                  balikModal: summary.paybackModerate !== null,
                  berisiko: summary.cashOutPct >= 30,
                  pembeliKurang: !customerCounts(summary).enough,
                },
                fakta: facts,
              }),
            },
          ],
        }),
      });
      if (!response.ok) {
        this.logger.warn(`Groq HTTP ${response.status}: ${(await response.text()).slice(0, 200)}. Memakai template.`);
        return fallback;
      }
      const body = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
      const content = body.choices?.[0]?.message?.content;
      if (!content) {
        this.logger.warn('Groq tidak mengembalikan isi. Memakai template.');
        return fallback;
      }

      const parsed = explanationSchema.safeParse(JSON.parse(content));
      if (!parsed.success) {
        this.logger.warn(`Format penjelasan dari Groq tidak sesuai: ${content.slice(0, 200)}. Memakai template.`);
        return fallback;
      }
      const explanation = fillExplanation(parsed.data.explanation, facts);
      if (explanation === null) {
        this.logger.warn(`Penjelasan dari Groq melanggar aturan angka atau bahasa: ${parsed.data.explanation.slice(0, 200)}. Memakai template.`);
        return fallback;
      }
      return { ...fallback, explanation, generatedBy: 'ai' };
    } catch (error) {
      this.logger.warn(`Panggilan Groq gagal: ${error instanceof Error ? error.message : String(error)}. Memakai template.`);
      return fallback;
    }
  }
}
