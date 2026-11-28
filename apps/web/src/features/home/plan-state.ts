import type { Plan } from './plans';
import { isCashSettings } from './cash-engine';
import { matchesReviewSnapshot, reviewSnapshot } from './review';

/** True when the saved simulation settings were made for the plan's current assumptions. */
export function hasCurrentSimulation(plan: Plan): boolean {
  return isCashSettings(plan.cashSettings) && matchesReviewSnapshot(plan.cashSettings.snapshot, reviewSnapshot(plan));
}

/**
 * What every save goes through: stamps `updatedAt`, and drops a plan back to
 * draft when its assumptions changed after the simulation was saved, so a
 * stale "simulated" status never points at numbers that no longer match.
 */
export function stampPlan(plan: Plan, now: number = Date.now()): Plan {
  const stale = plan.status === 'simulated' && !plan.example && !hasCurrentSimulation(plan);
  return { ...plan, status: stale ? 'draft' : plan.status, updatedAt: now };
}

export function invalidateLocationSignal(plan: Plan): Plan {
  const sales = plan.sales;
  const fromLocation = sales?.source === 'lokasi' || Boolean(sales && (['customersLow', 'customersHigh'] as const).some((key) =>
    sales.defaults?.[key]?.source === 'lokasi' && sales.defaults[key].value === sales[key]));
  return {
    ...plan,
    signal: undefined,
    sales: sales ? {
      ...sales, rampMonths: undefined,
      defaults: sales.defaults ? Object.fromEntries(Object.entries(sales.defaults).filter(([, origin]) => origin.source !== 'lokasi')) : undefined,
    } : undefined,
    salesNeedsReview: plan.salesNeedsReview || fromLocation,
    review: undefined,
    status: 'draft',
  };
}
