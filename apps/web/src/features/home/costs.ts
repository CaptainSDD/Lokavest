import { monthlyRevenue, type SalesAssumptions } from './sales';

export const investmentKeys = ['equipment', 'renovation', 'deposit'] as const;
export const fixedKeys = ['rent', 'wages', 'utilities', 'internet', 'other'] as const;
export const costKeys = [...investmentKeys, 'hpp', ...fixedKeys] as const;
export type CostKey = typeof costKeys[number];
export type CostAssumptions = Record<CostKey, number> & { source: 'manual' | 'example' };

export function isCostAssumptions(value: unknown): value is CostAssumptions {
  if (!value || typeof value !== 'object') return false;
  const c = value as CostAssumptions;
  return (c.source === 'manual' || c.source === 'example') && costKeys.every((key) => Number.isInteger(c[key]) && c[key] >= 0 && c[key] <= (key === 'hpp' ? 1_000_000_000 : 1_000_000_000_000));
}
export function costSummary(costs: CostAssumptions, sales: SalesAssumptions) {
  const investment = investmentKeys.reduce((sum, key) => sum + costs[key], 0);
  const fixed = fixedKeys.reduce((sum, key) => sum + costs[key], 0);
  const revenue = monthlyRevenue(sales);
  const scenario = (customers: number, income: number) => {
    const hpp = costs.hpp * customers * sales.days;
    return { revenue: income, hpp, fixed, profit: income - hpp - fixed };
  };
  return { investment, fixed, low: scenario(sales.customersLow, revenue.low), high: scenario(sales.customersHigh, revenue.high) };
}

// Explicit teaching examples, not market rates or advice about real costs.
export function exampleCosts(category: string): CostAssumptions {
  // Old drafts use the four early category names; new ones use the seven engine labels.
  const laundry = category === 'Jasa laundry' || category === 'Laundry', retail = category === 'Toko retail' || category === 'Minimarket' || category === 'Apotek', service = category === 'Jasa lainnya' || category === 'Salon / barbershop';
  return { equipment: laundry ? 20_000_000 : 8_000_000, renovation: 3_000_000, deposit: 2_000_000,
    hpp: laundry ? 10_000 : retail ? 25_000 : service ? 15_000 : 8_000,
    rent: 1_500_000, wages: 2_000_000, utilities: laundry ? 800_000 : 400_000, internet: 200_000, other: 300_000, source: 'example' };
}

export function initialCostFields(plan: { costs?: CostAssumptions; rent?: number; operating?: number }): Record<CostKey, string> {
  const fields = Object.fromEntries(costKeys.map((key) => [key, plan.costs ? String(plan.costs[key]) : ''])) as Record<CostKey, string>;
  if (!plan.costs) {
    if (plan.rent !== undefined) fields.rent = String(plan.rent);
    // Historical aggregate stays intact as "other"; do not invent its breakdown.
    if (plan.operating !== undefined) fields.other = String(plan.operating);
  }
  return fields;
}
