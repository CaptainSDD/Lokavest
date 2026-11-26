import { expect, it, vi } from 'vitest';
import { fundingSummary, isFundingAssumptions } from './funding';
import { readPlans } from './plans';

it('separates investment from available capital and handles funding shortfalls', () => {
  expect(fundingSummary({ ownCapital: 15_000_000, usesLoan: false }, 13_000_000)).toEqual({ total: 15_000_000, investment: 13_000_000, remainder: 2_000_000, installment: 0, totalRepayment: 0, interest: 0 });
  expect(fundingSummary({ ownCapital: 0, usesLoan: false }, 13_000_000).remainder).toBe(-13_000_000);
});
it('calculates an annuity against a known 12-month amortization and settles the balance', () => {
  const result = fundingSummary({ ownCapital: 5_000_000, usesLoan: true, principal: 10_000_000, annualRate: 12, months: 12 }, 13_000_000);
  expect(result.installment).toBeCloseTo(888487.886783, 4);
  expect(result.remainder).toBe(2_000_000);
  let balance = 10_000_000;
  for (let month = 0; month < 12; month++) balance = balance * 1.01 - result.installment;
  expect(Math.abs(balance)).toBeLessThan(0.0001);
  expect(result.interest).toBeCloseTo(result.totalRepayment - 10_000_000, 6);
});
it('handles zero interest, a one-month tenor and low interest stably', () => {
  expect(fundingSummary({ ownCapital: 0, usesLoan: true, principal: 12_000_000, annualRate: 0, months: 24 }, 0).installment).toBe(500_000);
  expect(fundingSummary({ ownCapital: 0, usesLoan: true, principal: 1_000_000, annualRate: 12, months: 1 }, 0).installment).toBeCloseTo(1_010_000, 5);
  expect(Number.isFinite(fundingSummary({ ownCapital: 0, usesLoan: true, principal: 1e12, annualRate: 0.01, months: 360 }, 0).installment)).toBe(true);
});
it('validates loan-only inputs conditionally and rejects invalid funding', () => {
  expect(isFundingAssumptions({ ownCapital: 0, usesLoan: false })).toBe(true);
  const valid = { ownCapital: 0, usesLoan: true, principal: 1_000_000, annualRate: 7.07, months: 12 };
  expect(isFundingAssumptions(valid)).toBe(true);
  for (const change of [{ ownCapital: -1 }, { principal: 0 }, { annualRate: 101 }, { annualRate: 1.111 }, { months: 0 }, { months: 1.5 }, { months: 361 }, { ownCapital: Infinity }]) expect(isFundingAssumptions({ ...valid, ...change })).toBe(false);
});
it('sanitizes corrupt optional funding without discarding older drafts or retaining inactive loan data', () => {
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify([{ id: 'old', name: 'Old', category: 'Retail', location: '', status: 'draft', step: 5, funding: { ownCapital: -1 } }, { id: 'none', name: 'None', category: 'Retail', location: '', status: 'draft', step: 5, funding: { ownCapital: 0, usesLoan: false, principal: 999 } }]) });
  try { const plans = readPlans('test'); expect(plans).toHaveLength(2); expect(plans[0]?.funding).toBeUndefined(); expect(plans[1]?.funding).toEqual({ ownCapital: 0, usesLoan: false }); } finally { vi.unstubAllGlobals(); }
});
