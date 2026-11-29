import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { ApiError, deleteAccountPlan, fetchAccountPlans, saveAccountPlan } from '../../lib/api';
import { parsePlans, readPlanStore, writePlanStore, type Plan, type PlanStore } from './plans';
import { stampPlan } from './plan-state';

type Status = 'device' | 'syncing' | 'synced' | 'pending';

export function mergePlans(local: Plan[], remote: Plan[], deleted: Set<string>): Plan[] {
  const plans = new Map(remote.map((plan) => [plan.id, plan]));
  for (const plan of local) {
    const account = plans.get(plan.id);
    if (!account || (plan.updatedAt ?? 0) > (account.updatedAt ?? 0)) plans.set(plan.id, plan);
  }
  return [...plans.values()].filter((plan) => !deleted.has(plan.id)).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

export function usePlans(key: string, user: User | null, storage: 'localStorage' | 'sessionStorage' = 'localStorage') {
  const [store, setStore] = useState(() => readPlanStore(key, storage));
  const current = useRef(store);
  const clock = useRef<{ time: number; measuredAt: number } | null>(null);
  const [status, setStatus] = useState<Status>(user ? 'syncing' : 'device');
  const [issue, setIssue] = useState('');
  const [revision, setRevision] = useState(0);
  const retry = useCallback(() => setRevision((value) => value + 1), []);

  const commit = useCallback((next: PlanStore) => {
    if (!writePlanStore(key, next, storage)) return false;
    current.current = next;
    setStore(next);
    return true;
  }, [key, storage]);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const { signal } = controller;
    const requestSignal = () => AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    function update(next: PlanStore) {
      if (signal.aborted) throw signal.reason;
      if (!commit(next)) throw new Error('PLAN_STORAGE_FAILED');
    }

    async function sync(account: User) {
      setStatus('syncing');
      setIssue('');
      try {
        const token = await account.getIdToken();
        if (signal.aborted) return;
        const response = await fetchAccountPlans(token, requestSignal());
        if (signal.aborted) return;
        if (Number.isFinite(response.serverTime)) clock.current = { time: response.serverTime!, measuredAt: performance.now() };
        const remote = parsePlans(response.plans);
        if (!Array.isArray(response.plans) || remote.length !== response.plans.length) throw new Error('INVALID_PLAN_LIST');
        const deleted = new Set(response.deletedIds ?? []);
        const pending = current.current.pendingDeletes.filter((id) => !deleted.has(id));
        update({ plans: mergePlans(current.current.plans, remote, new Set([...deleted, ...pending])), pendingDeletes: pending });

        for (const id of pending) {
          await deleteAccountPlan(token, id, requestSignal());
          update({ ...current.current, pendingDeletes: current.current.pendingDeletes.filter((item) => item !== id) });
        }

        const remoteById = new Map(remote.map((plan) => [plan.id, plan]));
        let limitReached = false;
        for (const plan of current.current.plans) {
          const accountPlan = remoteById.get(plan.id);
          if (accountPlan && (accountPlan.updatedAt ?? 0) >= (plan.updatedAt ?? 0)) continue;
          try {
            const response = await saveAccountPlan(token, { ...plan, updatedAt: plan.updatedAt ?? 0 }, requestSignal());
            const [saved] = parsePlans([response.plan]);
            if (!saved || saved.id !== plan.id) throw new Error('INVALID_PLAN_RESPONSE');
            if (!response.applied) {
              update({ ...current.current, plans: current.current.plans.map((item) => item === plan ? saved : item) });
            }
          } catch (error) {
            if (error instanceof ApiError && error.code === 'PLAN_DELETED') {
              update({ ...current.current, plans: current.current.plans.filter((item) => item.id !== plan.id) });
              continue;
            }
            if (error instanceof ApiError && error.code === 'PLAN_LIMIT_REACHED') {
              limitReached = true;
              continue;
            }
            throw error;
          }
        }
        if (!signal.aborted) {
          if (limitReached) setIssue('Batas 50 rencana akun tercapai. Hapus satu rencana untuk menyinkronkan sisanya.');
          setStatus(limitReached ? 'pending' : 'synced');
        }
      } catch (error) {
        if (signal.aborted) return;
        setStatus('pending');
        if (error instanceof ApiError && error.status === 400) {
          setIssue('Akun menolak rencana ini. Periksa jam perangkat dan data rencana.');
        } else {
          retryTimer = setTimeout(retry, 30_000);
        }
      }
    }

    void sync(user);
    window.addEventListener('online', retry);
    window.addEventListener('focus', retry);
    return () => {
      controller.abort();
      clearTimeout(retryTimer);
      window.removeEventListener('online', retry);
      window.removeEventListener('focus', retry);
    };
  }, [commit, user, revision, retry]);

  useEffect(() => {
    function pull(event: StorageEvent) {
      if (event.key !== key && event.key !== null) return;
      if (event.storageArea !== window[storage]) return;
      const next = readPlanStore(key, storage);
      current.current = next;
      setStore(next);
      if (user && next.pendingDeletes.length > 0) retry();
    }
    window.addEventListener('storage', pull);
    return () => window.removeEventListener('storage', pull);
  }, [key, retry, storage, user]);

  const save = useCallback((plan: Plan) => {
    if (plan.example) return false;
    const existing = current.current.plans.find((item) => item.id === plan.id);
    if (user && !existing && current.current.plans.length >= 50) {
      setIssue('Batas 50 rencana akun tercapai. Hapus satu rencana sebelum membuat rencana baru.');
      return false;
    }
    const anchor = clock.current;
    const now = anchor ? Math.round(anchor.time + performance.now() - anchor.measuredAt) : Date.now();
    const previous = existing?.updatedAt ?? 0;
    const stamped = stampPlan(plan, previous > now + 5 * 60_000 ? now : Math.max(now, previous + 1));
    if (!commit({ ...current.current, plans: [stamped, ...current.current.plans.filter((item) => item.id !== plan.id)] })) {
      setIssue('Rencana belum tersimpan. Periksa izin penyimpanan browser.');
      return false;
    }
    setIssue('');
    if (user) {
      setStatus('syncing');
      retry();
    }
    return true;
  }, [commit, retry, user]);

  function update(id: string, patch: (plan: Plan) => Plan | null) {
    const plan = current.current.plans.find((item) => item.id === id);
    const next = plan ? patch(plan) : null;
    return next !== null && save(next);
  }

  function remove(id: string) {
    const plans = current.current.plans.filter((plan) => plan.id !== id);
    if (plans.length === current.current.plans.length) return false;
    const pendingDeletes = user ? [...new Set([...current.current.pendingDeletes, id])] : current.current.pendingDeletes;
    if (!commit({ plans, pendingDeletes })) return false;
    if (user) retry();
    return true;
  }

  return { plans: store.plans, save, update, remove, status, issue, retry };
}
