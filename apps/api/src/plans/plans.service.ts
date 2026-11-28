import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Firestore } from 'firebase-admin/firestore';
import { ApiError } from '../common/errors';
import { FIRESTORE } from '../firebase/firebase.module';
import { MAX_PLANS_PER_USER, readPlanPayload, type PlanPayload } from './schemas';

export interface PutPlanResult {
  /** false when the account already held a newer edit of this plan; `plan` is then the stored one. */
  applied: boolean;
  plan: PlanPayload;
}

export interface PlansSnapshot {
  plans: PlanPayload[];
  deletedIds: string[];
}

/**
 * Plans live at `users/{uid}/plans/{planId}`, written only through the Admin
 * SDK (the Firestore rules deny every client path). Every method takes the
 * `uid` of the verified token and builds the path from it, so no request can
 * name another user's plans.
 *
 * Each document holds `{ name, updatedAt, json }`. The plan itself is kept as a
 * JSON string validated by the plan schema when written and cleaned on read.
 */
@Injectable()
export class PlansService {
  constructor(@Inject(FIRESTORE) private readonly firestore: Firestore | null) {}

  async list(uid: string): Promise<PlansSnapshot> {
    const snapshot = await this.plansOf(uid).get();
    const plans: PlanPayload[] = [];
    const deletedIds: string[] = [];
    for (const doc of snapshot.docs) {
      const data = doc.data();
      if (typeof data.deletedId === 'string') {
        deletedIds.push(data.deletedId);
        continue;
      }
      const plan = parseStored(data);
      if (plan !== null) plans.push(plan);
    }
    return { plans: plans.sort((a, b) => b.updatedAt - a.updatedAt), deletedIds };
  }

  async put(uid: string, plan: PlanPayload): Promise<PutPlanResult> {
    const firestore = this.requireFirestore();
    const collection = this.plansOf(uid);
    const ref = collection.doc(plan.id);

    return firestore.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.exists) {
        const data = existing.data();
        if (data?.deletedId !== undefined) {
          throw new ApiError(HttpStatus.GONE, 'PLAN_DELETED', 'Rencana ini sudah dihapus dari akun.');
        }
        const stored = parseStored(data);
        if (stored !== null && stored.updatedAt >= plan.updatedAt) return { applied: false, plan: stored };
      } else {
        const all = await transaction.get(collection.select('deletedId'));
        if (all.docs.filter((doc) => doc.data().deletedId === undefined).length >= MAX_PLANS_PER_USER) {
          throw planLimitReached();
        }
      }
      transaction.set(ref, { name: plan.name, updatedAt: plan.updatedAt, json: JSON.stringify(plan) });
      return { applied: true, plan };
    });
  }

  /** Idempotent: deleting a plan that is not there still succeeds. */
  async remove(uid: string, planId: string): Promise<void> {
    await this.plansOf(uid).doc(planId).set({ deletedId: planId });
  }

  private plansOf(uid: string) {
    return this.requireFirestore().collection('users').doc(uid).collection('plans');
  }

  private requireFirestore(): Firestore {
    if (this.firestore === null) {
      throw new ApiError(
        HttpStatus.SERVICE_UNAVAILABLE,
        'REQUEST_FAILED',
        'Firestore is not configured on the server, so plans cannot be saved to an account.',
      );
    }
    return this.firestore;
  }
}

function parseStored(data: unknown): PlanPayload | null {
  try {
    const json = (data as { json?: unknown } | undefined)?.json;
    if (typeof json !== 'string') return null;
    return readPlanPayload(JSON.parse(json));
  } catch {
    return null;
  }
}

function planLimitReached(): ApiError {
  return new ApiError(
    HttpStatus.CONFLICT,
    'PLAN_LIMIT_REACHED',
    `Akun ini sudah menyimpan ${MAX_PLANS_PER_USER} rencana. Hapus satu dulu untuk menyimpan yang baru.`,
    { limit: MAX_PLANS_PER_USER },
  );
}
