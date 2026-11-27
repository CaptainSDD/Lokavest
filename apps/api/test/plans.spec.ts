import { type ExecutionContext } from '@nestjs/common';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { ApiError } from '../src/common/errors';
import { ZodValidationPipe } from '../src/common/zod-validation.pipe';
import { type AuthenticatedRequest, VerifyTokenGuard } from '../src/auth/verify-token.guard';
import { PlansController } from '../src/plans/plans.controller';
import { PlansService } from '../src/plans/plans.service';
import { MAX_PLANS_PER_USER, planIdSchema, planSchema } from '../src/plans/schemas';

/** Minimal in-memory stand-in for `users/{uid}/plans`, keyed by full path. */
class FakePlansFirestore {
  readonly docs = new Map<string, unknown>();

  collection(name: string) {
    return this.col(name);
  }

  private col(path: string) {
    const docs = this.docs;
    const snapshot = () => {
      const keys = [...docs.keys()].filter(
        (k) => k.startsWith(`${path}/`) && !k.slice(path.length + 1).includes('/'),
      );
      return { size: keys.length, docs: keys.map((k) => ({ id: k, data: () => docs.get(k) })) };
    };
    return {
      get: async () => snapshot(),
      select: () => ({ get: async () => snapshot() }),
      doc: (id: string) => {
        const key = `${path}/${id}`;
        return {
          key,
          get: async () => ({ exists: docs.has(key), data: () => docs.get(key) }),
          delete: async () => void docs.delete(key),
          collection: (sub: string) => this.col(`${key}/${sub}`),
        };
      },
    };
  }

  async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    const tx = {
      get: async (target: { get: () => Promise<unknown> }) => target.get(),
      set: (ref: { key: string }, data: unknown) => void this.docs.set(ref.key, data),
    };
    return fn(tx);
  }
}

const plan = (id: string, updatedAt: number, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Rencana ${id}`,
  updatedAt,
  ...extra,
});

function setup() {
  const firestore = new FakePlansFirestore();
  const service = new PlansService(firestore as unknown as Firestore);
  return { firestore, service, controller: new PlansController(service) };
}

const request = (uid: string) => ({ uid }) as AuthenticatedRequest;

describe('plan schema', () => {
  it('keeps unknown plan fields and requires id, name and updatedAt', () => {
    expect(planSchema.parse(plan('a', 5, { seed: 7 }))).toMatchObject({ seed: 7 });
    expect(planSchema.safeParse({ id: 'a', name: 'x' }).success).toBe(false);
    expect(planSchema.safeParse(plan('a', -1)).success).toBe(false);
    expect(planSchema.safeParse(plan('a', 1.5)).success).toBe(false);
    expect(planSchema.safeParse({ ...plan('a', 1), name: '   ' }).success).toBe(false);
  });

  it('rejects ids that could escape a path and oversized plans', () => {
    expect(planSchema.safeParse(plan('../x', 1)).success).toBe(false);
    expect(planSchema.safeParse(plan('a/b', 1)).success).toBe(false);
    expect(planSchema.safeParse(plan('a', 1, { blob: 'x'.repeat(250_000) })).success).toBe(false);
  });
});

describe('PlansService', () => {
  it('stores a plan under users/{uid}/plans and lists it back', async () => {
    const { service, firestore } = setup();
    const result = await service.put('u1', plan('p1', 100, { seed: 3 }));

    expect(result.applied).toBe(true);
    expect([...firestore.docs.keys()]).toEqual(['users/u1/plans/p1']);
    expect(await service.list('u1')).toEqual([plan('p1', 100, { seed: 3 })]);
  });

  it('lists newest edit first', async () => {
    const { service } = setup();
    await service.put('u1', plan('old', 1));
    await service.put('u1', plan('new', 9));
    expect((await service.list('u1')).map((p) => p.id)).toEqual(['new', 'old']);
  });

  it('keeps the newest edit when an older one arrives, and returns the stored plan', async () => {
    const { service } = setup();
    await service.put('u1', plan('p1', 200, { note: 'new' }));

    const stale = await service.put('u1', plan('p1', 100, { note: 'old' }));
    expect(stale.applied).toBe(false);
    expect(stale.plan).toMatchObject({ updatedAt: 200, note: 'new' });
    expect(await service.list('u1')).toEqual([plan('p1', 200, { note: 'new' })]);

    const newer = await service.put('u1', plan('p1', 300, { note: 'newest' }));
    expect(newer.applied).toBe(true);
    expect((await service.list('u1'))[0]).toMatchObject({ note: 'newest' });
  });

  it('treats the same edit sent twice as applied (idempotent)', async () => {
    const { service } = setup();
    await service.put('u1', plan('p1', 100));
    expect((await service.put('u1', plan('p1', 100))).applied).toBe(true);
  });

  it('refuses a 51st plan with PLAN_LIMIT_REACHED but still allows updating an existing one', async () => {
    const { service } = setup();
    for (let i = 0; i < MAX_PLANS_PER_USER; i++) await service.put('u1', plan(`p${i}`, i));

    await expect(service.put('u1', plan('extra', 999))).rejects.toMatchObject({ code: 'PLAN_LIMIT_REACHED' });
    await expect(service.put('u1', plan('extra', 999))).rejects.toBeInstanceOf(ApiError);
    expect((await service.put('u1', plan('p0', 5000))).applied).toBe(true);
    expect(await service.list('u1')).toHaveLength(MAX_PLANS_PER_USER);
  });

  it('counts the limit per user', async () => {
    const { service } = setup();
    for (let i = 0; i < MAX_PLANS_PER_USER; i++) await service.put('u1', plan(`p${i}`, i));
    expect((await service.put('u2', plan('p0', 1))).applied).toBe(true);
  });

  it('never reads or deletes plans of another user', async () => {
    const { service } = setup();
    await service.put('alice', plan('p1', 1));
    await service.put('bob', plan('p1', 2));

    expect((await service.list('alice'))[0]?.updatedAt).toBe(1);
    await service.remove('bob', 'p1');
    expect(await service.list('bob')).toEqual([]);
    expect(await service.list('alice')).toHaveLength(1);
  });

  it('deleting a missing plan succeeds', async () => {
    const { service } = setup();
    await expect(service.remove('u1', 'nope')).resolves.toBeUndefined();
  });

  it('skips stored documents it cannot read instead of failing the list', async () => {
    const { service, firestore } = setup();
    firestore.docs.set('users/u1/plans/bad', { json: '{not json' });
    await service.put('u1', plan('ok', 1));
    expect((await service.list('u1')).map((p) => p.id)).toEqual(['ok']);
  });

  it('answers 503 when Firestore is not configured', async () => {
    const service = new PlansService(null);
    await expect(service.list('u1')).rejects.toMatchObject({ code: 'REQUEST_FAILED' });
  });
});

describe('PlansController', () => {
  it('uses the uid from the verified token, not anything in the body', async () => {
    const { controller, service } = setup();
    await controller.put(request('alice'), 'p1', plan('p1', 1, { uid: 'bob' }));

    expect(await controller.list(request('alice'))).toEqual({ plans: [plan('p1', 1, { uid: 'bob' })] });
    expect(await service.list('bob')).toEqual([]);
  });

  it('rejects a body whose id differs from the path', async () => {
    const { controller } = setup();
    await expect(controller.put(request('u1'), 'p1', plan('p2', 1))).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
  });

  it('delete returns { deleted: true }', async () => {
    const { controller } = setup();
    await controller.put(request('u1'), 'p1', plan('p1', 1));
    await expect(controller.remove(request('u1'), 'p1')).resolves.toEqual({ deleted: true });
    expect(await controller.list(request('u1'))).toEqual({ plans: [] });
  });

  it('validates the path id', () => {
    const pipe = new ZodValidationPipe(planIdSchema);
    expect(() => pipe.transform('../etc')).toThrow(ApiError);
    expect(pipe.transform('plan_1-a')).toBe('plan_1-a');
  });
});

describe('PlansController auth', () => {
  const context = (authorization?: string) => {
    const req = { headers: authorization === undefined ? {} : { authorization } } as unknown as AuthenticatedRequest;
    return { req, ctx: { switchToHttp: () => ({ getRequest: () => req }) } as unknown as ExecutionContext };
  };
  const auth = {
    verifyIdToken: async (token: string) => {
      if (token !== 'good') throw new Error('bad');
      return { uid: 'u1', email: 'a@example.com', email_verified: false };
    },
  };

  it('puts VerifyTokenGuard on the whole controller', () => {
    const guards = Reflect.getMetadata('__guards__', PlansController) as unknown[];
    expect(guards).toContain(VerifyTokenGuard);
  });

  it('rejects missing and invalid tokens, accepts a good one', async () => {
    const guard = new VerifyTokenGuard(auth as unknown as Auth);
    await expect(guard.canActivate(context().ctx)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(guard.canActivate(context('Bearer nope').ctx)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    const ok = context('Bearer good');
    await expect(guard.canActivate(ok.ctx)).resolves.toBe(true);
    expect(ok.req.uid).toBe('u1');
  });
});
