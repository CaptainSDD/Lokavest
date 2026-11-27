import type { Plan } from './plans';
import { isCashSettings } from './cash-engine';
import { reviewSnapshot } from './review';

/** True when the saved simulation settings were made for the plan's current assumptions. */
export function hasCurrentSimulation(plan: Plan): boolean {
  return isCashSettings(plan.cashSettings) && plan.cashSettings.snapshot === reviewSnapshot(plan);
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
