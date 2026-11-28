import { expect, it } from 'vitest';
import type { Plan } from './plans';
import { mergePlans } from './usePlans';

const plan = (id: string, name: string, updatedAt?: number): Plan => ({
  id, name, updatedAt, category: '', location: '', status: 'draft', step: 1,
});

it('keeps the most recent edit and prefers the account on a tie', () => {
  const local = [plan('a', 'local newer', 10), plan('b', 'local older', 1), plan('c', 'local tie', 5), plan('d', 'legacy')];
  const remote = [plan('a', 'account older', 9), plan('b', 'account newer', 2), plan('c', 'account tie', 5)];
  expect(mergePlans(local, remote, new Set()).map(({ name }) => name))
    .toEqual(['local newer', 'account tie', 'account newer', 'legacy']);
});

it('does not resurrect deleted plans from either copy', () => {
  expect(mergePlans([plan('a', 'local', 10)], [plan('b', 'account', 2)], new Set(['a', 'b']))).toEqual([]);
});
