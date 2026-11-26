import { expect, it } from 'vitest';
import type { Plan } from './plans';
import { exampleCosts } from './costs';
import { exampleSales } from './sales';
import { isReviewCurrent, missingAssumptions, reviewSnapshot } from './review';
const plan: Plan = { id: 'test', name: 'Kedai', category: 'Makanan & minuman', location: 'Ijen', coordinates: { lat: -7.97, lng: 112.62 }, locationConfirmed: true, status: 'draft', step: 6, sales: exampleSales('Makanan & minuman'), costs: exampleCosts('Makanan & minuman'), funding: { ownCapital: 0, usesLoan: false } };
it('requires each section while allowing valid zero capital and costs', () => {
  expect(missingAssumptions(plan)).toEqual([]);
  expect(missingAssumptions({ ...plan, locationConfirmed: false, sales: undefined, funding: undefined }).map(s => s.route)).toEqual(['lokasi', 'penjualan', 'modal']);
});
it('tracks assumptions independently of navigation progress and review timestamps', () => {
  const reviewed = { ...plan, review: { snapshot: reviewSnapshot(plan), reviewedAt: '2026-11-24T00:00:00Z' } };
  expect(isReviewCurrent(reviewed)).toBe(true);
  expect(isReviewCurrent({ ...reviewed, step: 5 })).toBe(true);
  for (const changes of [{ name: 'Baru' }, { location: 'Alamat baru' }, { funding: { ownCapital: 1, usesLoan: false as const } }, { costs: { ...plan.costs!, hpp: 999 } }, { sales: { ...plan.sales!, price: 999 } }]) expect(isReviewCurrent({ ...reviewed, ...changes })).toBe(false);
});
it('does not accept a snapshot when a mandatory assumption is absent', () => {
  const incomplete = { ...plan, costs: undefined };
  expect(isReviewCurrent({ ...incomplete, review: { snapshot: reviewSnapshot(incomplete), reviewedAt: '2026-11-24T00:00:00Z' } })).toBe(false);
});
