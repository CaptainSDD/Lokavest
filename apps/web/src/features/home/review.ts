import { isCoordinate, type Plan } from './plans';
import { isSalesAssumptions } from './sales';
import { isCostAssumptions } from './costs';
import { isFundingAssumptions } from './funding';

export type PlanReview = { snapshot: string; reviewedAt: string };
export function missingAssumptions(plan: Plan) {
  return [
    { label: 'Identitas usaha', route: 'identitas', valid: !!plan.name.trim() && !!plan.category.trim() },
    { label: 'Lokasi usaha', route: 'lokasi', valid: plan.locationConfirmed === true && isCoordinate(plan.coordinates) && !!plan.location.trim() },
    { label: 'Perkiraan penjualan', route: 'penjualan', valid: isSalesAssumptions(plan.sales) },
    { label: 'Biaya usaha', route: 'biaya', valid: isCostAssumptions(plan.costs) },
    { label: 'Modal dan pinjaman', route: 'modal', valid: isFundingAssumptions(plan.funding) },
  ].filter((section) => !section.valid);
}
export function reviewSnapshot(plan: Plan) {
  return JSON.stringify({ name: plan.name, category: plan.category, location: plan.location, coordinates: plan.coordinates, locationConfirmed: plan.locationConfirmed, sales: plan.sales, costs: plan.costs, funding: plan.funding });
}
export function isReviewCurrent(plan: Plan) {
  return missingAssumptions(plan).length === 0 && plan.review?.snapshot === reviewSnapshot(plan);
}
