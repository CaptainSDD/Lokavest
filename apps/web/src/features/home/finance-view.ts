import { runSimulation, sensitivity, stressTests, type FinanceInput, type FinanceResult, type FinanceSummary, type MonthPercentiles, type SensitivityBar, type StressOutcome } from '@framing/scoring';
import { categoryLabel } from './finance-plan';
import type { Plan } from './plans';

/** Live what-if multipliers from the sliders. 1 = as planned. Never saved. */
export type Adjust = { sales: number; price: number; fixed: number };
export const NO_ADJUST: Adjust = { sales: 1, price: 1, fixed: 1 };

export function applyAdjust(input: FinanceInput, adj: Adjust): FinanceInput {
  return {
    ...input,
    customersLow: input.customersLow * adj.sales,
    customersHigh: input.customersHigh * adj.sales,
    price: input.price * adj.price,
    fixedMonthly: input.fixedMonthly * adj.fixed,
  };
}

export type Analysis = { result: FinanceResult; stress: StressOutcome[]; bars: SensitivityBar[] };

export function analyse(input: FinanceInput): Analysis {
  return { result: runSimulation(input), stress: stressTests(input), bars: sensitivity(input) };
}

export function paybackText(months: number | null, horizon: number): string {
  return months === null ? `tidak balik modal dalam ${horizon} bulan` : `bulan ke-${months}`;
}

export function toSummary(plan: Plan, input: FinanceInput, a: Analysis): FinanceSummary {
  const { result } = a;
  const last = result.months[result.months.length - 1] as MonthPercentiles;
  return {
    categoryLabel: plan.businessType ? categoryLabel(plan.businessType) : plan.category,
    horizonMonths: result.horizonMonths,
    hasLocationData: plan.signal !== undefined,
    ...(plan.signal ? { locationScore: plan.signal.score, confidence: plan.signal.confidence } : {}),
    initialInvestment: Math.round(input.initialInvestment),
    openingCash: Math.round(result.openingCash),
    monthlyInstallment: Math.round(result.monthlyInstallment),
    breakEvenCustomersPerDay: Math.round(result.breakEvenCustomersPerDay * 10) / 10,
    medianCustomersPerDay: Math.round(((input.customersLow + input.customersHigh) / 2) * 10) / 10,
    paybackConservative: result.payback.conservative,
    paybackModerate: result.payback.moderate,
    paybackOptimistic: result.payback.optimistic,
    cashOutPct: Math.round(result.cashOutProbability * 100),
    endCashP10: Math.round(last.p10),
    endCashP50: Math.round(last.p50),
    endCashP90: Math.round(last.p90),
    stress: a.stress.map((s) => ({ label: s.label, paybackModerate: s.result.payback.moderate, cashOutPct: Math.round(s.result.cashOutProbability * 100) })),
  };
}

export type Verdict = { winner: 'a' | 'b' | 'tie'; reason: string };

/** A location wins only when its median payback is at least 2 months faster, or the other never pays back. */
export function compareLocations(a: FinanceResult, b: FinanceResult): Verdict {
  const pa = a.payback.moderate;
  const pb = b.payback.moderate;
  if (pa === null && pb === null) return { winner: 'tie', reason: 'Keduanya tidak balik modal dalam rentang simulasi.' };
  if (pa === null) return { winner: 'b', reason: 'Lokasi A tidak balik modal dalam rentang simulasi, lokasi B balik modal.' };
  if (pb === null) return { winner: 'a', reason: 'Lokasi B tidak balik modal dalam rentang simulasi, lokasi A balik modal.' };
  if (Math.abs(pa - pb) >= 2) return pa < pb ? { winner: 'a', reason: `Lokasi A balik modal ${pb - pa} bulan lebih cepat (skenario moderat).` } : { winner: 'b', reason: `Lokasi B balik modal ${pa - pb} bulan lebih cepat (skenario moderat).` };
  return { winner: 'tie', reason: 'Selisih balik modal kurang dari 2 bulan: setara dalam ketidakpastian.' };
}

export type Geometry = { band: string; median: string; zeroY: number; ticks: { y: number; label: string }[]; xTicks: { x: number; label: string }[]; plot: { left: number; right: number; top: number; bottom: number } };

/** SVG paths for the P10–P90 band and the median line. */
export function chartGeometry(months: MonthPercentiles[], openingCash: number, width: number, height: number): Geometry {
  const plot = { left: 64, right: width - 12, top: 12, bottom: height - 28 };
  const all = [openingCash, 0, ...months.flatMap((m) => [m.p10, m.p90])];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (hi === lo) hi = lo + 1;
  const pad = (hi - lo) * 0.05;
  lo -= pad; hi += pad;
  const n = months.length;
  const x = (i: number) => plot.left + ((plot.right - plot.left) * i) / n; // i = 0 is the opening balance
  const y = (v: number) => plot.bottom - ((plot.bottom - plot.top) * (v - lo)) / (hi - lo);
  const pts = (pick: (m: MonthPercentiles) => number, start: number) => [[x(0), y(start)] as const, ...months.map((m, i) => [x(i + 1), y(pick(m))] as const)];
  const line = (p: readonly (readonly [number, number])[]) => p.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
  const upper = pts((m) => m.p90, openingCash);
  const lower = pts((m) => m.p10, openingCash).reverse();
  const band = `${line(upper)} ${lower.map(([px, py]) => `L${px.toFixed(1)},${py.toFixed(1)}`).join(' ')} Z`;
  const step = niceStep((hi - lo) / 4);
  const ticks: Geometry['ticks'] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push({ y: y(v), label: `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(v / 1_000_000)} jt` });
  const every = n <= 12 ? 1 : n <= 18 ? 2 : 3;
  const xTicks = [0, ...months.map((m) => m.month).filter((mo) => mo % every === 0)].map((mo) => ({ x: x(mo), label: mo === 0 ? 'Awal' : `B${mo}` }));
  return { band, median: line(pts((m) => m.p50, openingCash)), zeroY: y(0), ticks, xTicks, plot };
}

function niceStep(raw: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1))));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
