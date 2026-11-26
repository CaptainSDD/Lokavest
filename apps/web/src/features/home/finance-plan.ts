import { CATEGORY_TEMPLATES, MONTE_CARLO, validateFinanceInput, type BusinessType, type FinanceInput } from '@framing/scoring';
import type { CapitalAssumptions, CostAssumptions, Plan, PlanCostItem } from './plans';

export const CATEGORY_OPTIONS: { value: BusinessType; label: string }[] = (Object.keys(CATEGORY_TEMPLATES) as BusinessType[])
  .map((value) => ({ value, label: CATEGORY_TEMPLATES[value].label }));

export const categoryLabel = (type: BusinessType) => CATEGORY_TEMPLATES[type].label;

export function defaultCosts(type: BusinessType): CostAssumptions {
  const t = CATEGORY_TEMPLATES[type];
  const item = (i: (typeof t.investment)[number]): PlanCostItem => ({ id: i.id, label: i.label, amount: i.amount, defaultAmount: i.amount, source: i.source, reference: i.reference });
  return { investment: t.investment.map(item), fixed: t.fixed.map(item), cogsRate: t.cogsRate, defaultCogsRate: t.cogsRate };
}

export const sumItems = (items: PlanCostItem[]) => items.reduce((total, i) => total + i.amount, 0);

/** Starting capital: all equity, no loan, 18 months. The user changes it in step 5. */
export function defaultCapital(costs: CostAssumptions): CapitalAssumptions {
  return { equity: Math.ceil(sumItems(costs.investment) / 1_000_000) * 1_000_000, loan: 0, ratePct: 12, tenorMonths: 0, horizonMonths: 18 };
}

/** Stable per-plan seed, so one plan always draws the same chart. */
export function seedFor(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

export type FinanceBuild = { input: FinanceInput; errors: string[] } | { input: null; errors: string[] };

/** Assembles the engine input from a plan. `input` is null while a step is still missing. */
export function buildFinanceInput(plan: Plan, runs: number = MONTE_CARLO.defaultRuns): FinanceBuild {
  const missing: string[] = [];
  if (!plan.sales) missing.push('Lengkapi perkiraan penjualan.');
  if (!plan.costs) missing.push('Lengkapi biaya usaha.');
  if (!plan.capital) missing.push('Lengkapi modal dan pinjaman.');
  if (!plan.sales || !plan.costs || !plan.capital) return { input: null, errors: missing };
  const { sales, costs, capital } = plan;
  const input: FinanceInput = {
    customersLow: sales.customersLow,
    customersHigh: sales.customersHigh,
    price: sales.price,
    cogsRate: costs.cogsRate,
    daysPerMonth: sales.days,
    fixedMonthly: sumItems(costs.fixed),
    initialInvestment: sumItems(costs.investment),
    equity: capital.equity,
    loanPrincipal: capital.loan,
    annualRatePct: capital.ratePct,
    tenorMonths: capital.loan > 0 ? capital.tenorMonths : 0,
    rampMonths: sales.rampMonths ?? (plan.businessType ? CATEGORY_TEMPLATES[plan.businessType].baseRampMonths : 3),
    horizonMonths: capital.horizonMonths,
    runs,
    seed: plan.seed ?? seedFor(plan.id),
  };
  return { input, errors: validateFinanceInput(input) };
}

export const rupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Math.round(n));
export const juta = (n: number) => `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n / 1_000_000)} jt`;
