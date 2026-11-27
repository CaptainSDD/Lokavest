import { MONTE_CARLO } from './constants.js';
import { aggregateMetrics, runMetrics } from './metrics.js';
import { monthlyInstallment, totalInterest } from './loan.js';
import { createRng, normal, percentile, triangular } from './rng.js';
import type { FinanceInput, FinanceResult, MonthPercentiles, RunMetrics, ScenarioMonths, Shocks } from './types.js';

const NO_SHOCK: Shocks = { sales: 1, fixedCost: 1, extraRampMonths: 0 };

/** Sales level in month `m` (1-based): climbs from `rampStart` to 1 over `ramp` months. */
export function rampFactor(month: number, ramp: number): number {
  if (ramp <= 0) return 1;
  return Math.min(1, MONTE_CARLO.rampStart + ((1 - MONTE_CARLO.rampStart) * (month - 1)) / ramp);
}

/** Problems that make a simulation meaningless. Empty = ready to run. */
export function validateFinanceInput(input: FinanceInput): string[] {
  const errors: string[] = [];
  if (!(input.price > 0)) errors.push('Harga rata-rata per transaksi harus lebih dari nol.');
  if (!(input.customersLow >= 0) || input.customersHigh < input.customersLow) {
    errors.push('Pelanggan saat ramai harus sama atau lebih banyak daripada saat sepi.');
  }
  if (!(input.cogsRate >= 0 && input.cogsRate <= 0.95)) errors.push('HPP harus antara 0% dan 95% dari omzet.');
  if (!(input.daysPerMonth >= 1 && input.daysPerMonth <= 31)) errors.push('Hari buka per bulan harus antara 1 dan 31.');
  if (input.fixedMonthly < 0 || input.initialInvestment < 0) errors.push('Biaya tidak boleh negatif.');
  if (input.equity < 0 || input.loanPrincipal < 0) errors.push('Modal tidak boleh negatif.');
  if (input.loanPrincipal > 0 && !(input.tenorMonths >= 1)) errors.push('Isi tenor pinjaman minimal 1 bulan.');
  if (input.annualRatePct < 0) errors.push('Bunga tidak boleh negatif.');
  const shortfall = input.initialInvestment - (input.equity + input.loanPrincipal);
  if (shortfall > 0) errors.push(`Modal kurang Rp${Math.ceil(shortfall).toLocaleString('id-ID')} untuk menutup investasi awal.`);
  return errors;
}

/**
 * Steady-state customers per day at which gross margin pays fixed costs and the
 * instalment. Infinity when margin per customer is zero.
 */
export function breakEvenCustomers(input: FinanceInput, installment: number, fixedFactor = 1): number {
  const margin = input.price * (1 - input.cogsRate) * input.daysPerMonth;
  return margin > 0 ? (input.fixedMonthly * fixedFactor + installment) / margin : Infinity;
}

/**
 * Monte Carlo over `horizonMonths`. Each run draws a sales level once from a
 * triangular distribution over [low, high] and a price factor, then adds
 * month-to-month noise. Cash = opening cash + operating cash flow − instalments.
 *
 * Payback = first month cumulative operating cash flow (before debt service)
 * reaches the initial investment. Cash-out = balance below zero in any month.
 *
 * Pure and seeded: same input, same output.
 */
export function runSimulation(input: FinanceInput): FinanceResult {
  const shocks: Shocks = { ...NO_SHOCK, ...input.shocks };
  const months = input.horizonMonths;
  const runs = Math.max(1, Math.floor(input.runs));
  const rng = createRng(input.seed);
  const installment = monthlyInstallment(input.loanPrincipal, input.annualRatePct, input.tenorMonths);
  const openingCash = input.equity + input.loanPrincipal - input.initialInvestment;
  const ramp = input.rampMonths + shocks.extraRampMonths;
  const fixed = input.fixedMonthly * shocks.fixedCost;
  const low = input.customersLow * shocks.sales;
  const high = input.customersHigh * shocks.sales;
  const mode = (low + high) / 2;

  const balances = Array.from({ length: months }, () => new Float64Array(runs));
  const paybacks = new Float64Array(runs);
  let cashOuts = 0;
  let reached = 0;
  const perRun: RunMetrics[] = [];
  const grossRate = 1 - input.cogsRate;
  const breakEvenRevenue = grossRate > 0 ? (fixed + installment) / grossRate : Infinity;

  for (let r = 0; r < runs; r++) {
    const level = triangular(rng, low, mode, high);
    const priceFactor = Math.max(0.5, 1 + MONTE_CARLO.priceSd * normal(rng));
    let balance = openingCash;
    let cumulativeOperating = 0;
    let payback = Infinity;
    let totalRevenue = 0;
    let totalOperating = 0;
    let wentNegative = false;
    for (let m = 1; m <= months; m++) {
      const noise = Math.max(0, 1 + MONTE_CARLO.monthlyNoiseSd * normal(rng));
      const customers = level * rampFactor(m, ramp) * noise;
      const revenue = customers * input.daysPerMonth * input.price * priceFactor;
      const operating = revenue * (1 - input.cogsRate) - fixed;
      const debt = m <= input.tenorMonths ? installment : 0;
      totalRevenue += revenue;
      totalOperating += operating;
      balance += operating - debt;
      cumulativeOperating += operating;
      if (balance < 0) wentNegative = true;
      if (payback === Infinity && cumulativeOperating >= input.initialInvestment) payback = m;
      (balances[m - 1] as Float64Array)[r] = balance;
    }
    if (wentNegative) cashOuts++;
    if (payback !== Infinity) reached++;
    paybacks[r] = payback;
    perRun.push(
      runMetrics({
        totalOperatingProfit: totalOperating,
        totalRevenue,
        initialInvestment: input.initialInvestment,
        projectedMonthlyRevenue: level * input.daysPerMonth * input.price * priceFactor,
        breakEvenMonthlyRevenue: breakEvenRevenue,
      }),
    );
  }

  const curve: MonthPercentiles[] = balances.map((values, i) => {
    values.sort();
    return { month: i + 1, p10: percentile(values, 0.1), p50: percentile(values, 0.5), p90: percentile(values, 0.9) };
  });
  paybacks.sort();
  // Slow payback is the conservative case, so conservative reads the 90th percentile of months.
  const scenario = (p: number): number | null => {
    const v = percentile(paybacks, p);
    return Number.isFinite(v) ? Math.ceil(v) : null;
  };
  const payback: ScenarioMonths = { conservative: scenario(0.9), moderate: scenario(0.5), optimistic: scenario(0.1) };

  return {
    horizonMonths: months,
    runs,
    seed: input.seed,
    openingCash,
    monthlyInstallment: installment,
    totalInterest: totalInterest(input.loanPrincipal, input.annualRatePct, input.tenorMonths),
    breakEvenCustomersPerDay: breakEvenCustomers(input, installment, shocks.fixedCost),
    cashOutProbability: cashOuts / runs,
    paybackReachedProbability: reached / runs,
    payback,
    metrics: aggregateMetrics(perRun),
    months: curve,
  };
}

/**
 * Deterministic month the investment is paid back with no randomness, for
 * sensitivity bars. `null` when not reached within the horizon.
 */
export function deterministicPayback(input: FinanceInput): number | null {
  const shocks: Shocks = { ...NO_SHOCK, ...input.shocks };
  const ramp = input.rampMonths + shocks.extraRampMonths;
  const customers = ((input.customersLow + input.customersHigh) / 2) * shocks.sales;
  let cumulative = 0;
  for (let m = 1; m <= input.horizonMonths; m++) {
    const revenue = customers * rampFactor(m, ramp) * input.daysPerMonth * input.price;
    cumulative += revenue * (1 - input.cogsRate) - input.fixedMonthly * shocks.fixedCost;
    if (cumulative >= input.initialInvestment) return m;
  }
  return null;
}
