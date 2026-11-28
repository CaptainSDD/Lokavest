import { createHash } from 'node:crypto';
import { type CanActivate, type ExecutionContext, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Firestore } from 'firebase-admin/firestore';
import type { AuthenticatedRequest } from '../auth/verify-token.guard';
import { ApiError } from './errors';
import type { Env } from '../config/env';
import { FIRESTORE } from '../firebase/firebase.module';

const WINDOW_MS = 60_000;
const LIMITS: Record<string, number> = { explainFinance: 10, opportunities: 4 };

@Injectable()
export class ProviderQuotaGuard implements CanActivate {
  constructor(
    @Inject(FIRESTORE) private readonly store: Firestore | null,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.config.get('NODE_ENV', { infer: true }) !== 'production' || !this.store) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const route = context.getHandler().name;
    const key = createHash('sha256').update(request.uid + ':' + route).digest('hex');
    const ref = this.store.collection('analysisQuota').doc(key);
    const now = Date.now();
    const windowStart = Math.floor(now / WINDOW_MS) * WINDOW_MS;
    const limit = LIMITS[route] ?? 30;
    const allowed = await this.store.runTransaction(async (transaction) => {
      const saved = (await transaction.get(ref)).data();
      const count = saved?.windowStart === windowStart && typeof saved.count === 'number' ? saved.count : 0;
      if (count >= limit) return false;
      transaction.set(ref, { count: count + 1, windowStart, expiresAt: new Date(windowStart + 2 * WINDOW_MS) });
      return true;
    });

    if (!allowed) throw new ApiError(HttpStatus.TOO_MANY_REQUESTS, 'RATE_LIMITED', 'Terlalu banyak permintaan. Tunggu satu menit sebelum mencoba lagi.');
    return true;
  }
}
