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
  if (spread.p10 !== null && spread.p90 !== null) parts.push(`Rentang P10–P90: ${format(spread.p10)} sampai ${format(spread.p90)}.`);
  if (spread.computableShare < 1) parts.push(`Hanya ${pct(spread.computableShare)} jalur simulasi yang bisa dihitung.`);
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
    tooltip: 'Payback period: bulan pertama ketika akumulasi arus operasi (omzet dikurangi HPP dan biaya tetap, sebelum cicilan dan pajak) menutup investasi awal. Dihitung untuk skenario konservatif (P10), moderat (P50), dan optimistis (P90).',
    interpretation: noInvestment ? 'Tidak ada investasi awal yang perlu dikembalikan.'
      : moderate === null ? `Pada skenario moderat, investasi awal belum kembali dalam ${horizon} bulan.`
      : `Pada skenario moderat, investasi awal kembali di bulan ke-${moderate}.`,
    rows: noInvestment ? undefined : [
      { label: 'Konservatif', value: month(conservative, horizon) },
      { label: 'Moderat', value: month(moderate, horizon) },
      { label: 'Optimistis', value: month(optimistic, horizon) },
    ],
    note: noInvestment ? undefined : `${pct(result.paybackProbability)} jalur simulasi menutup investasi dalam ${horizon} bulan.`,
  });

  // Break-even: customers per day.
  const be = result.breakEvenCustomers;
  cards.push({
    id: 'break-even', label: 'Titik impas',
    value: be === null ? UNAVAILABLE : `${int(be)} pelanggan/hari`,
    available: be !== null, tone: 'neutral', chip: be === null ? UNAVAILABLE : 'Target harian',
    tooltip: 'Break-even point: jumlah transaksi minimum per hari agar pendapatan menutup HPP, biaya tetap, dan cicilan pinjaman. Dibulatkan ke atas, belum termasuk pajak.',
    interpretation: be === null ? 'Harga jual tidak menyisakan margin untuk menutup biaya tetap, jadi titik impas tidak bisa dicapai.'
      : `Kamu perlu sekitar ${int(be)} pelanggan per hari agar usaha tidak rugi.`,
  });

  // Cash-out probability.
  const cashOut = result.depletedProbability;
  cards.push({
    id: 'cash-out', label: 'Peluang kas habis', value: pct(cashOut), available: true,
    tone: cashOut < 0.1 ? 'good' : cashOut < 0.3 ? 'warn' : 'bad',
    chip: cashOut < 0.1 ? 'Rendah' : cashOut < 0.3 ? 'Sedang' : 'Tinggi',
    tooltip: `Cash depletion probability: bagian dari ${int(result.paths)} jalur simulasi yang saldo kasnya di bawah nol setidaknya sekali dalam ${horizon} bulan. Ini estimasi berdasarkan asumsi, bukan probabilitas empiris.`,
    interpretation: `Sekitar ${pct(cashOut)} skenario membuat kas menjadi negatif dalam ${horizon} bulan.`,
  });

  // ROI.
  const roiMid = roi.p50;
  cards.push({
    id: 'roi', label: 'ROI', value: roiMid === null ? UNAVAILABLE : pct(roiMid), available: roiMid !== null,
    tone: roiMid === null ? 'neutral' : roiMid > 0 ? 'good' : 'bad',
    chip: roiMid === null ? UNAVAILABLE : roiMid > 0 ? 'Untung' : 'Rugi',
    tooltip: `Return on Investment: akumulasi laba operasional selama ${horizon} bulan dibagi investasi awal. Laba operasional = omzet − HPP − biaya tetap, sebelum cicilan dan pajak. Nilai utama memakai skenario moderat (P50).`,
    interpretation: roiMid === null ? 'ROI tidak bisa dihitung karena tidak ada investasi awal.'
      : roiMid > 0 ? `Dalam ${horizon} bulan, laba operasional setara ${pct(roiMid)} dari investasi awal.`
      : `Dalam ${horizon} bulan, usaha belum menghasilkan laba operasional yang menutup investasi awal.`,
    note: roiMid === null ? undefined : spreadNote(roi, pct, `Periode ${horizon} bulan, dari laba operasional ÷ investasi awal.`),
  });

  // Profit margin.
  const pmMid = profitMargin.p50;
  cards.push({
    id: 'profit-margin', label: 'Profit Margin', value: pmMid === null ? UNAVAILABLE : pct(pmMid), available: pmMid !== null,
    tone: pmMid === null ? 'neutral' : pmMid > 0 ? 'good' : 'bad',
    chip: pmMid === null ? UNAVAILABLE : pmMid > 0 ? 'Untung' : 'Rugi',
    tooltip: `Profit Margin: laba operasional dibagi total pendapatan selama ${horizon} bulan. Nilai utama memakai skenario moderat (P50).`,
    interpretation: pmMid === null ? 'Margin keuntungan tidak bisa dihitung karena pendapatan bernilai nol.'
      : pmMid > 0 ? `Dari tiap Rp100 pendapatan, sekitar Rp${Math.round(pmMid * 100).toLocaleString('id-ID')} menjadi laba operasional.`
      : 'Pendapatan belum cukup menutup HPP dan biaya tetap, jadi margin operasional negatif.',
    note: pmMid === null ? undefined : spreadNote(profitMargin, pct, `Periode ${horizon} bulan.`),
  });

  // Margin of safety.
  const mos = marginOfSafety.p50;
  cards.push({
    id: 'margin-of-safety', label: 'Margin of Safety', value: mos === null ? UNAVAILABLE : pct(mos), available: mos !== null,
    tone: mos === null ? 'neutral' : mos >= 0.2 ? 'good' : mos >= 0 ? 'warn' : 'bad',
    chip: mos === null ? UNAVAILABLE : mos >= 0.2 ? 'Aman' : mos >= 0 ? 'Tipis' : 'Di bawah impas',
    tooltip: 'Margin of Safety: selisih proyeksi penjualan dan penjualan di titik impas, dibagi proyeksi penjualan. Negatif berarti proyeksi penjualan belum mencapai titik impas. Nilai utama memakai skenario moderat (P50).',
    interpretation: mos === null ? 'Tidak bisa dihitung karena penjualan nol atau titik impas tidak bisa dicapai.'
      : mos >= 0 ? `Penjualan bisa turun sekitar ${pct(mos)} sebelum usaha mencapai titik impas.`
      : `Proyeksi penjualan masih ${pct(Math.abs(mos))} di bawah titik impas.`,
    note: mos === null ? undefined : spreadNote(marginOfSafety, pct, 'Dari proyeksi penjualan bulanan.'),
  });
  return cards;
}
