import type { ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Firestore } from 'firebase-admin/firestore';
import { ProviderQuotaGuard } from '../src/common/provider-quota.guard';
import type { Env } from '../src/config/env';

function context(uid: string): ExecutionContext {
  function explainFinance() {}
  return { getHandler: () => explainFinance, switchToHttp: () => ({ getRequest: () => ({ uid }) }) } as unknown as ExecutionContext;
}

it('shares a provider budget between instances, with separate buckets per account', async () => {
  const documents = new Map<string, unknown>();
  const firestore = {
    collection: () => ({ doc: (id: string) => id }),
    runTransaction: (run: (transaction: unknown) => unknown) => run({
      get: async (id: string) => ({ data: () => documents.get(id) }),
      set: (id: string, patch: unknown) => documents.set(id, patch),
    }),
  } as unknown as Firestore;
  const config = { get: () => 'production' } as unknown as ConfigService<Env, true>;
  const first = new ProviderQuotaGuard(firestore, config);
  const second = new ProviderQuotaGuard(firestore, config);
  const clock = jest.spyOn(Date, 'now').mockReturnValue(180_000);
  try {
    for (let i = 0; i < 10; i++) await expect((i % 2 ? first : second).canActivate(context('a'))).resolves.toBe(true);
    await expect(second.canActivate(context('a'))).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    await expect(first.canActivate(context('b'))).resolves.toBe(true);
    clock.mockReturnValue(240_000);
    await expect(first.canActivate(context('a'))).resolves.toBe(true);
  } finally {
    clock.mockRestore();
  }
});
