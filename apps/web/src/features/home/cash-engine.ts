import { MONTE_CARLO, runSimulation, validateFinanceInput, type FinanceInput, type FinanceResult } from '@framing/scoring';
import { isSalesAssumptions, type SalesAssumptions } from './sales';
import { fixedKeys, investmentKeys, isCostAssumptions, type CostAssumptions } from './costs';
import { isFundingAssumptions, type FundingAssumptions } from './funding';

export type CashInput = { sales: SalesAssumptions; costs: CostAssumptions; funding: FundingAssumptions };
export type CashHorizon = 12 | 18 | 24;
export type CashSettings = { version: 1; months: CashHorizon; salesChange: number; seed: number; snapshot: string };
export type CashMonth = { month: number; p10: number; p50: number; p90: number };
/** Runs per simulation: the engine default, so the wizard and `packages/scoring` agree. */
export const CASH_PATHS: number = MONTE_CARLO.defaultRuns;
export const CASH_SEED = 2601124;
export const CASH_HORIZONS: readonly CashHorizon[] = [12, 18, 24];

export function isCashSettings(value: unknown): value is CashSettings {
  if (!value || typeof value !== 'object') return false;
  const s = value as CashSettings;
  return s.version === 1 && CASH_HORIZONS.includes(s.months) && Number.isInteger(s.salesChange) && s.salesChange >= -50 && s.salesChange <= 50
    && Number.isInteger(s.seed) && s.seed >= 0 && s.seed <= 0xffffffff && typeof s.snapshot === 'string';
}

/**
 * Translates the wizard's saved assumptions into the engine's input. The only
 * conversion is HPP: the wizard stores Rp per transaction, the engine a share
 * of revenue, so `cogsRate = HPP ÷ price` (unrounded).
 */
export function toFinanceInput(input: CashInput, settings: Pick<CashSettings, 'months' | 'salesChange' | 'seed'>, runs = CASH_PATHS): FinanceInput {
  const { sales, costs, funding } = input;
  return {
    customersLow: sales.customersLow,
    customersHigh: sales.customersHigh,
    price: sales.price,
    cogsRate: costs.hpp / sales.price,
    daysPerMonth: sales.days,
    fixedMonthly: fixedKeys.reduce((sum, key) => sum + costs[key], 0),
    initialInvestment: investmentKeys.reduce((sum, key) => sum + costs[key], 0),
    equity: funding.ownCapital,
    loanPrincipal: funding.usesLoan ? funding.principal : 0,
    annualRatePct: funding.usesLoan ? funding.annualRate : 0,
    tenorMonths: funding.usesLoan ? funding.months : 0,
    rampMonths: sales.rampMonths ?? 0,
    horizonMonths: settings.months,
    runs,
    seed: settings.seed,
    shocks: { sales: 1 + settings.salesChange / 100 },
  };
}

/**
 * Runs the wizard's plan through `runSimulation` from `@framing/scoring`, the
 * same engine documented in docs/finance.md. Month 0 is the cash left after
 * the initial investment. `issues` lists what makes the plan unfit to run
 * (for example a capital shortfall); the caller decides whether to block.
 */
export function simulateCash(input: CashInput, settings: Pick<CashSettings, 'months' | 'salesChange' | 'seed'>, paths = CASH_PATHS) {
  if (!isSalesAssumptions(input.sales) || !isCostAssumptions(input.costs) || !isFundingAssumptions(input.funding)
    || !isCashSettings({ ...settings, version: 1, snapshot: '' }) || !Number.isInteger(paths) || paths < 1 || paths > 10000) throw new Error('INVALID_CASH_INPUT');
  const financeInput = toFinanceInput(input, settings, paths);
  const result: FinanceResult = runSimulation(financeInput);
  const opening = result.openingCash;
  const months: CashMonth[] = [{ month: 0, p10: opening, p50: opening, p90: opening }, ...result.months];
  const breakEven = result.breakEvenCustomersPerDay;
  return {
    months,
    paths: result.runs,
    investment: financeInput.initialInvestment,
    /** Share of runs whose balance goes below zero in some month. A balance of exactly 0 is not a deficit. */
    depletedProbability: result.cashOutProbability,
    startingCash: opening,
    paybackProbability: result.paybackReachedProbability,
    payback: result.payback,
    medianPayback: result.payback.moderate,
    /** Customers/day covering HPP, fixed costs and the loan instalment. Exact value; `breakEvenCustomers` is it rounded up for display. */
    breakEvenCustomersExact: Number.isFinite(breakEven) ? breakEven : null,
    breakEvenCustomers: Number.isFinite(breakEven) ? Math.ceil(breakEven) : null,
    installment: result.monthlyInstallment,
    issues: validateFinanceInput(financeInput),
    finance: result,
  };
}
export type CashResult = ReturnType<typeof simulateCash>;
