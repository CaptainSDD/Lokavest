import { isCoordinate, type Plan } from './plans';
import { isSalesAssumptions } from './sales';
import { isCostAssumptions } from './costs';
import { isFundingAssumptions } from './funding';

export type PlanReview = { snapshot: string; reviewedAt: string };
export function missingAssumptions(plan: Plan) {
  return [
    { label: 'Identitas usaha', route: 'identitas', valid: !!plan.name.trim() && !!plan.category.trim() },
    { label: 'Lokasi usaha', route: 'lokasi', valid: plan.locationConfirmed === true && isCoordinate(plan.coordinates) && !!plan.location.trim() },
    { label: 'Perkiraan penjualan', route: 'penjualan', valid: !plan.salesNeedsReview && isSalesAssumptions(plan.sales) },
    { label: 'Biaya usaha', route: 'biaya', valid: isCostAssumptions(plan.costs) },
    { label: 'Modal dan pinjaman', route: 'modal', valid: isFundingAssumptions(plan.funding) },
  ].filter((section) => !section.valid);
}
export function reviewSnapshot(plan: Plan) {
  return JSON.stringify({ name: plan.name, category: plan.category, location: plan.location, coordinates: plan.coordinates, locationConfirmed: plan.locationConfirmed, sales: plan.sales, costs: plan.costs, funding: plan.funding });
}
function normalizeSnapshot(snapshot: string): string {
  return JSON.stringify(JSON.parse(snapshot), (_key: string, value: unknown) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  });
}

/** Saved reviews can come back with their fields reordered by API validation. */
export function matchesReviewSnapshot(snapshot: string | undefined, expected: string): boolean {
  if (typeof snapshot !== 'string') return false;
  if (snapshot === expected) return true;
  try {
    return normalizeSnapshot(snapshot) === normalizeSnapshot(expected);
  } catch {
    return false;
  }
}

export function isReviewCurrent(plan: Plan) {
  return missingAssumptions(plan).length === 0 && matchesReviewSnapshot(plan.review?.snapshot, reviewSnapshot(plan));
}
