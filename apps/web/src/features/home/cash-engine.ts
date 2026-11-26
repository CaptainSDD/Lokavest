import { isSalesAssumptions, type SalesAssumptions } from './sales';
import { fixedKeys, investmentKeys, isCostAssumptions, type CostAssumptions } from './costs';
import { fundingSummary, isFundingAssumptions, type FundingAssumptions } from './funding';

export type CashInput = { sales: SalesAssumptions; costs: CostAssumptions; funding: FundingAssumptions };
export type CashSettings = { version: 1; months: 12 | 24; salesChange: number; seed: number; snapshot: string };
export type CashMonth = { month: number; p10: number; p50: number; p90: number };
export const CASH_PATHS = 1500;
export const CASH_SEED = 2601124;
export function isCashSettings(value: unknown): value is CashSettings {
  if (!value || typeof value !== 'object') return false;
  const s = value as CashSettings;
  return s.version === 1 && (s.months === 12 || s.months === 24) && Number.isInteger(s.salesChange) && s.salesChange >= -50 && s.salesChange <= 50
    && Number.isInteger(s.seed) && s.seed >= 0 && s.seed <= 0xffffffff && typeof s.snapshot === 'string';
}
function random(seed: number) {
  let state = seed >>> 0;
  return () => { state += 0x6d2b79f5; let t = state; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function quantile(sorted: number[], q: number) {
  const index = (sorted.length - 1) * q, low = Math.floor(index), fraction = index - low;
  return sorted[low]! + (sorted[Math.ceil(index)]! - sorted[low]!) * fraction;
}
export function simulateCash(input: CashInput, settings: Pick<CashSettings, 'months' | 'salesChange' | 'seed'>, paths = CASH_PATHS) {
  if (!isSalesAssumptions(input.sales) || !isCostAssumptions(input.costs) || !isFundingAssumptions(input.funding)
    || !isCashSettings({ ...settings, version: 1, snapshot: '' }) || !Number.isInteger(paths) || paths < 1 || paths > 10000) throw new Error('INVALID_CASH_INPUT');
  const { sales, costs, funding } = input;
  const investment = investmentKeys.reduce((sum, key) => sum + costs[key], 0);
  const fixed = fixedKeys.reduce((sum, key) => sum + costs[key], 0);
  const financing = fundingSummary(funding, investment);
  const buckets = Array.from({ length: settings.months + 1 }, () => [] as number[]);
  const payments = Array.from({ length: settings.months + 1 }, () => 0);
  let debt = funding.usesLoan ? funding.principal : 0;
  for (let month = 1; month <= settings.months; month++) {
    if (funding.usesLoan && month <= funding.months) {
      const due = debt * (1 + funding.annualRate / 1200);
      payments[month] = month === funding.months ? due : Math.min(due, financing.installment);
      debt = Math.max(0, due - payments[month]!);
    }
  }
  let depleted = 0;
  const paybacks: number[] = [];
  for (let path = 0; path < paths; path++) {
    // Each path owns its stream: horizon and stress changes reuse common draws.
    const next = random((settings.seed ^ Math.imul(path + 1, 0x9e3779b9)) >>> 0);
    let cash = financing.remainder, operatingTotal = 0;
    let failed = cash <= 0, payback = investment === 0 ? 0 : Infinity;
    buckets[0]!.push(cash);
    for (let month = 1; month <= settings.months; month++) {
      const customers = (sales.customersLow + next() * (sales.customersHigh - sales.customersLow)) * (1 + settings.salesChange / 100);
      const transactions = customers * sales.days;
      const operating = transactions * (sales.price - costs.hpp) - fixed;
      operatingTotal += operating;
      cash += operating - payments[month]!;
      failed ||= cash <= 0;
      if (!Number.isFinite(payback) && operatingTotal >= investment) payback = month;
      buckets[month]!.push(cash);
    }
    if (failed) depleted++;
    paybacks.push(payback);
  }
  const months: CashMonth[] = buckets.map((values, month) => { values.sort((a, b) => a - b); return { month, p10: quantile(values, .1), p50: quantile(values, .5), p90: quantile(values, .9) }; });
  paybacks.sort((a, b) => a - b);
  const medianPayback = paybacks[Math.ceil(paths * .5) - 1]!;
  const margin = sales.price - costs.hpp;
  return { months, paths, depletedProbability: depleted / paths, startingCash: financing.remainder,
    paybackProbability: paybacks.filter(Number.isFinite).length / paths, medianPayback: Number.isFinite(medianPayback) ? medianPayback : null,
    breakEvenCustomers: margin > 0 ? Math.ceil(fixed / (margin * sales.days)) : fixed === 0 && margin === 0 ? 0 : null };
}
export type CashResult = ReturnType<typeof simulateCash>;
