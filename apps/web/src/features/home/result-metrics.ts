import type { MetricSpread } from '@framing/scoring';
import { simulateCash, type CashResult } from './cash-engine';
import { hasCurrentSimulation } from './plan-state';
import type { Plan } from './plans';
import { isReviewCurrent } from './review';

export type MetricTone = 'good' | 'warn' | 'bad' | 'neutral';
export type MetricCardSpec = {
  id: 'payback' | 'break-even' | 'cash-out' | 'roi' | 'profit-margin' | 'margin-of-safety';
  label: string;
  value: string;
  /** False when the engine could not compute the metric: shown as "Tidak tersedia", never as 0. */
  available: boolean;
  tone: MetricTone;
  /** Short status chip text. Colour is never the only signal. */
  chip: string;
  /** Technical definition, shown in the tooltip. */
  tooltip: string;
  /** One-line plain Indonesian reading of the number. */
  interpretation: string;
  rows?: { label: string; value: string }[];
  note?: string;
};

export const UNAVAILABLE = 'Tidak tersedia';
const pct = (value: number) => new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 }).format(value);
const int = (value: number) => value.toLocaleString('id-ID');
const month = (value: number | null, horizon: number) => value === null ? `Belum dalam ${horizon} bulan` : `Bulan ${value}`;

/**
 * The saved simulation of a plan, recomputed from its saved assumptions (same
 * inputs and seed always give the same numbers). `null` unless the plan is
 * really simulated and its settings still match its assumptions: the home page
 * shows real results or nothing.
 */
export function savedResult(plan: Plan): { result: CashResult; horizon: number } | null {
  if (plan.example || plan.status !== 'simulated' || !plan.sales || !plan.costs || !plan.funding || !plan.cashSettings) return null;
  if (!hasCurrentSimulation(plan) || !isReviewCurrent(plan)) return null;
  try {
    const result = simulateCash({ sales: plan.sales, costs: plan.costs, funding: plan.funding }, plan.cashSettings);
    return result.issues.length > 0 ? null : { result, horizon: plan.cashSettings.months };
  } catch { return null; }
}

function spreadNote(spread: MetricSpread, format: (value: number) => string, base: string): string {
  const parts = [base];
  if (spread.p10 !== null && spread.p90 !== null) parts.push(`Dari kurang laku sampai laris: ${format(spread.p10)} sampai ${format(spread.p90)}.`);
  if (spread.computableShare < 1) parts.push(`Hanya ${pct(spread.computableShare)} kemungkinan yang bisa dihitung.`);
  return parts.join(' ');
}

export function buildMetricCards(result: CashResult, horizon: number): MetricCardSpec[] {
  const { roi, profitMargin, marginOfSafety } = result.finance.metrics;
  const cards: MetricCardSpec[] = [];

  // Payback: three scenarios, moderate is the headline.
  const { conservative, moderate, optimistic } = result.payback;
  const noInvestment = result.investment <= 0;
  cards.push({
    id: 'payback', label: 'Balik modal',
    value: noInvestment ? UNAVAILABLE : moderate === null ? `Belum balik modal dalam ${horizon} bulan` : `Bulan ${moderate}`,
    available: !noInvestment,
    tone: noInvestment ? 'neutral' : moderate === null ? 'bad' : 'good',
    chip: noInvestment ? UNAVAILABLE : moderate === null ? 'Belum tercapai' : 'Tercapai',
    tooltip: 'Bulan pertama saat total untung usaha (uang masuk dikurangi modal bahan dan biaya rutin, sebelum cicilan dan pajak) sudah menutup biaya sebelum buka.',
    interpretation: noInvestment ? 'Tidak ada biaya sebelum buka yang perlu kembali.'
      : moderate === null ? `Biasanya, uang untuk buka usaha belum kembali dalam ${horizon} bulan.`
      : `Biasanya, uang untuk buka usaha sudah kembali di bulan ke-${moderate}.`,
    rows: noInvestment ? undefined : [
      { label: 'Kalau kurang laku', value: month(conservative, horizon) },
      { label: 'Biasanya', value: month(moderate, horizon) },
      { label: 'Kalau laris', value: month(optimistic, horizon) },
    ],
    note: noInvestment ? undefined : `${pct(result.paybackProbability)} kemungkinan sudah balik modal dalam ${horizon} bulan.`,
  });

  // Break-even: customers per day.
  const be = result.breakEvenCustomers;
  cards.push({
    id: 'break-even', label: 'Pembeli minimal supaya tidak rugi',
    value: be === null ? UNAVAILABLE : `${int(be)} pembeli/hari`,
    available: be !== null, tone: 'neutral', chip: be === null ? UNAVAILABLE : 'Target harian',
    tooltip: 'Jumlah pembeli paling sedikit per hari supaya uang masuk menutup modal bahan, biaya rutin, dan cicilan. Dibulatkan ke atas, belum termasuk pajak.',
    interpretation: be === null ? 'Harga jual tidak menyisakan uang untuk menutup biaya rutin, jadi usaha tidak bisa sampai tidak rugi.'
      : `Kamu perlu sekitar ${int(be)} pembeli per hari supaya usaha tidak rugi.`,
  });

  // Cash-out probability.
  const cashOut = result.depletedProbability;
  cards.push({
    id: 'cash-out', label: 'Risiko uang habis', value: pct(cashOut), available: true,
    tone: cashOut < 0.1 ? 'good' : cashOut < 0.3 ? 'warn' : 'bad',
    chip: cashOut < 0.1 ? 'Rendah' : cashOut < 0.3 ? 'Sedang' : 'Tinggi',
    tooltip: `Dari ${int(result.paths)} kemungkinan, berapa persen yang uang tunainya pernah minus dalam ${horizon} bulan. Ini perkiraan dari isianmu, bukan peluang yang diukur dari usaha nyata.`,
    interpretation: `Sekitar ${pct(cashOut)} kemungkinan membuat uang tunai jadi minus dalam ${horizon} bulan.`,
  });

  // ROI.
  const roiMid = roi.p50;
  cards.push({
    id: 'roi', label: 'Untung dibanding biaya buka', value: roiMid === null ? UNAVAILABLE : pct(roiMid), available: roiMid !== null,
    tone: roiMid === null ? 'neutral' : roiMid > 0 ? 'good' : 'bad',
    chip: roiMid === null ? UNAVAILABLE : roiMid > 0 ? 'Untung' : 'Rugi',
    tooltip: `Total untung usaha selama ${horizon} bulan dibagi biaya sebelum buka. Untung di sini = uang masuk − modal bahan − biaya rutin, sebelum cicilan dan pajak. Memakai hasil yang biasanya terjadi.`,
    interpretation: roiMid === null ? 'Tidak bisa dihitung karena tidak ada biaya sebelum buka.'
      : roiMid > 0 ? `Dalam ${horizon} bulan, total untung usaha setara ${pct(roiMid)} dari biaya sebelum buka.`
      : `Dalam ${horizon} bulan, usaha belum menghasilkan untung yang menutup biaya sebelum buka.`,
    note: roiMid === null ? undefined : spreadNote(roi, pct, `Dihitung selama ${horizon} bulan.`),
  });

  // Profit margin.
  const pmMid = profitMargin.p50;
  cards.push({
    id: 'profit-margin', label: 'Bagian untung dari penjualan', value: pmMid === null ? UNAVAILABLE : pct(pmMid), available: pmMid !== null,
    tone: pmMid === null ? 'neutral' : pmMid > 0 ? 'good' : 'bad',
    chip: pmMid === null ? UNAVAILABLE : pmMid > 0 ? 'Untung' : 'Rugi',
    tooltip: `Total untung usaha dibagi total uang masuk selama ${horizon} bulan. Memakai hasil yang biasanya terjadi.`,
    interpretation: pmMid === null ? 'Tidak bisa dihitung karena tidak ada uang masuk.'
      : pmMid > 0 ? `Dari tiap Rp100 uang masuk, sekitar Rp${Math.round(pmMid * 100).toLocaleString('id-ID')} menjadi untung usaha.`
      : 'Uang masuk belum cukup menutup modal bahan dan biaya rutin, jadi usaha rugi.',
    note: pmMid === null ? undefined : spreadNote(profitMargin, pct, `Dihitung selama ${horizon} bulan.`),
  });

  // Margin of safety.
  const mos = marginOfSafety.p50;
  cards.push({
    id: 'margin-of-safety', label: 'Batas aman penjualan turun', value: mos === null ? UNAVAILABLE : pct(mos), available: mos !== null,
    tone: mos === null ? 'neutral' : mos >= 0.2 ? 'good' : mos >= 0 ? 'warn' : 'bad',
    chip: mos === null ? UNAVAILABLE : mos >= 0.2 ? 'Aman' : mos >= 0 ? 'Tipis' : 'Masih rugi',
    tooltip: 'Seberapa jauh perkiraan penjualan berada di atas batas supaya tidak rugi. Angka minus berarti perkiraan penjualan belum sampai batas itu. Memakai hasil yang biasanya terjadi.',
    interpretation: mos === null ? 'Tidak bisa dihitung karena penjualan nol atau usaha tidak bisa sampai tidak rugi.'
      : mos >= 0 ? `Penjualan boleh turun sekitar ${pct(mos)} sebelum usaha mulai rugi.`
      : `Perkiraan penjualan masih ${pct(Math.abs(mos))} di bawah batas supaya tidak rugi.`,
    note: mos === null ? undefined : spreadNote(marginOfSafety, pct, 'Dari perkiraan penjualan bulanan.'),
  });
  return cards;
}
