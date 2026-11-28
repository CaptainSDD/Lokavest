import { expect, it } from 'vitest';
import type { Plan } from './plans';
import { reviewSnapshot } from './review';
import { hasCurrentSimulation, invalidateLocationSignal, stampPlan } from './plan-state';
import { buildMetricCards, savedResult, UNAVAILABLE } from './result-metrics';
import { simulateCash } from './cash-engine';

const base: Plan = {
  id: 'p1', name: 'Kedai', category: 'Minuman', location: 'Tembalang', coordinates: { lat: -7, lng: 110.4 }, locationConfirmed: true, status: 'draft', step: 6,
  sales: { price: 20000, customersLow: 10, customersHigh: 14, days: 20, source: 'manual' },
  costs: { equipment: 1000000, renovation: 0, deposit: 0, hpp: 5000, rent: 500000, wages: 0, utilities: 0, internet: 0, other: 0, source: 'manual' },
  funding: { ownCapital: 2000000, usesLoan: false },
};
const reviewed: Plan = { ...base, review: { snapshot: reviewSnapshot(base), reviewedAt: 'x' } };
const simulated: Plan = { ...reviewed, status: 'simulated', cashSettings: { version: 1, months: 12, salesChange: 0, seed: 42, snapshot: reviewSnapshot(reviewed) } };

it('stamps updatedAt on every save', () => {
  expect(stampPlan(base, 1234).updatedAt).toBe(1234);
  expect(stampPlan(simulated, 99).updatedAt).toBe(99);
});

it('keeps simulated while the saved simulation matches the assumptions', () => {
  expect(hasCurrentSimulation(simulated)).toBe(true);
  expect(stampPlan(simulated, 1).status).toBe('simulated');
});

it('falls back to draft when assumptions change after the simulation was saved', () => {
  const edited: Plan = { ...simulated, funding: { ownCapital: 3000000, usesLoan: false } };
  expect(stampPlan(edited, 1).status).toBe('draft');
});

it('never gives results for examples, drafts or stale plans', () => {
  expect(savedResult({ ...simulated, example: true })).toBeNull();
  expect(savedResult(reviewed)).toBeNull();
  expect(savedResult({ ...simulated, funding: { ownCapital: 3000000, usesLoan: false } })).toBeNull();
  expect(savedResult({ id: 'contoh', name: 'Kopi', category: 'x', location: 'y', status: 'simulated', step: 6, example: true })).toBeNull();
});

it('returns the real engine result for a current simulated plan', () => {
  const saved = savedResult(simulated)!;
  expect(saved.horizon).toBe(12);
  expect(saved.result.months).toEqual(simulateCash({ sales: base.sales!, costs: base.costs!, funding: base.funding! }, simulated.cashSettings!).months);
});

it('builds the six cards with the engine numbers and no fake values', () => {
  const { result, horizon } = savedResult(simulated)!;
  const cards = buildMetricCards(result, horizon);
  expect(cards.map((c) => c.id)).toEqual(['payback', 'break-even', 'cash-out', 'roi', 'profit-margin', 'margin-of-safety']);
  expect(cards.find((c) => c.id === 'payback')!.rows).toHaveLength(3);
  for (const c of cards) { expect(c.tooltip.length).toBeGreaterThan(20); expect(c.interpretation.length).toBeGreaterThan(10); }
  expect(cards.map((c) => c.value).join(' ')).not.toMatch(/Rp45|18–24/);
});

it('shows "Tidak tersedia" for metrics the engine could not compute', () => {
  const { result, horizon } = savedResult(simulated)!;
  const nulls = { ...result, breakEvenCustomers: null, finance: { ...result.finance, metrics: {
    roi: { p10: null, p50: null, p90: null, computableShare: 0 },
    profitMargin: { p10: null, p50: null, p90: null, computableShare: 0 },
    marginOfSafety: { p10: null, p50: null, p90: null, computableShare: 0 } } } };
  const cards = buildMetricCards(nulls, horizon);
  for (const id of ['break-even', 'roi', 'profit-margin', 'margin-of-safety']) {
    const card = cards.find((c) => c.id === id)!;
    expect(card.value).toBe(UNAVAILABLE);
    expect(card.available).toBe(false);
    expect(card.value).not.toMatch(/0/);
  }
});

it('says payback was not reached within the horizon', () => {
  const { result, horizon } = savedResult(simulated)!;
  const card = buildMetricCards({ ...result, payback: { conservative: null, moderate: null, optimistic: 5 } }, horizon).find((c) => c.id === 'payback')!;
  expect(card.value).toBe('Belum balik modal dalam 12 bulan');
  expect(card.rows![2]!.value).toBe('Bulan 5');
});


it('requires reviewing location-derived sales when the point or category changes', () => {
  const plan: Plan = {
    id: 'old', name: 'Kopi', category: 'Minuman', location: 'Semarang', step: 6, status: 'simulated',
    sales: { price: 20000, customersLow: 15, customersHigh: 30, days: 26, source: 'lokasi', rampMonths: 4,
      defaults: { customersLow: { value: 15, source: 'lokasi' }, price: { value: 20000, source: 'example' } } },
  };
  const next = invalidateLocationSignal(plan);
  expect(next.status).toBe('draft');
  expect(next.salesNeedsReview).toBe(true);
  expect(next.sales?.rampMonths).toBeUndefined();
  expect(next.sales?.defaults).toEqual({ price: { value: 20000, source: 'example' } });
});


it('accepts a saved simulation after the API reorders the assumptions without changing their values', () => {
  const unordered = JSON.stringify(JSON.parse(reviewSnapshot(simulated)), (_key, value) =>
    value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).reverse()) : value);
  const synced = {
    ...simulated,
    review: { ...simulated.review!, snapshot: unordered },
    cashSettings: { ...simulated.cashSettings!, snapshot: unordered },
  };
  expect(hasCurrentSimulation(synced)).toBe(true);
  expect(savedResult(synced)).not.toBeNull();
  expect(savedResult({ ...synced, location: 'Titik lain' })).toBeNull();
});
