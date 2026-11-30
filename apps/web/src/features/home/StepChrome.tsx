import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Plan } from './plans';
import { isReviewCurrent, missingAssumptions } from './review';

/**
 * Shared chrome for the plan wizard so every step reads the same way: a named six-step
 * stepper at the top, one sticky action bar at the bottom (one primary, one quiet draft save),
 * and the calculation caveats folded into a single "Batasan perhitungan" disclosure.
 */

const STEPS = [
  ['identitas', 'Identitas'],
  ['lokasi', 'Lokasi'],
  ['penjualan', 'Penjualan'],
  ['biaya', 'Biaya'],
  ['modal', 'Modal'],
  ['tinjau', 'Tinjau'],
] as const;

/** Route order; a plan's `step` is the furthest step it has reached, and no later route may be opened. */
export const STEP_ROUTES = ['identitas', 'lokasi', 'penjualan', 'biaya', 'modal', 'tinjau'] as const;
export const stepNumber = (route: string) => route === 'simulasi' ? 6 : STEP_ROUTES.indexOf(route as (typeof STEP_ROUTES)[number]) + 1;

export function PlanStepper({ plan, current, guestIdentityPath }: { plan: Plan; current: number; guestIdentityPath?: string }) {
  const missing = new Set(missingAssumptions(plan).map((section) => section.route));
  const base = `/beranda/rencana/${plan.id}`;
  return <nav className="fh-stepper" aria-label="Langkah rencana">
    <p className="visually-hidden">Langkah {current} dari {STEPS.length}</p>
    <ol>
      {STEPS.map(([route, name], index) => {
        const n = index + 1;
        const isCurrent = n === current;
        const done = route === 'tinjau' ? isReviewCurrent(plan) : !missing.has(route);
        // Steps only move forward: earlier steps can be reopened to edit, later ones stay locked until reached with "Lanjut".
        const reachable = isCurrent || n < current;
        const state = isCurrent ? 'is-current' : !reachable ? 'is-locked' : done ? 'is-done' : 'is-open';
        const body = <><span className="fh-stepper-n" aria-hidden="true">{done && reachable && !isCurrent ? <Check /> : n}</span><span className="fh-stepper-name">{name}</span>
          {!isCurrent && <span className="visually-hidden">{!reachable ? ', belum bisa dibuka' : done ? ', selesai' : ''}</span>}</>;
        return <li key={route} className={state}>
          {reachable && !isCurrent ? <Link to={route === 'identitas' && guestIdentityPath ? guestIdentityPath : `${base}/${route}`}>{body}</Link>
            : <span aria-current={isCurrent ? 'step' : undefined} aria-disabled={isCurrent ? undefined : true}>{body}</span>}
        </li>;
      })}
    </ol>
  </nav>;
}

/** The same six named steps before a plan exists (the identity step): step 1 is current, the rest are locked. */
export function NewPlanStepper() {
  return <nav className="fh-stepper" aria-label="Langkah rencana">
    <p className="visually-hidden">Langkah 1 dari {STEPS.length}</p>
    <ol>
      {STEPS.map(([route, name], index) => {
        const current = index === 0;
        return <li key={route} className={current ? 'is-current' : 'is-locked'}>
          <span aria-current={current ? 'step' : undefined} aria-disabled={current ? undefined : true}>
            <span className="fh-stepper-n" aria-hidden="true">{index + 1}</span><span className="fh-stepper-name">{name}</span>
            {!current && <span className="visually-hidden">, belum bisa dibuka</span>}
          </span>
        </li>;
      })}
    </ol>
  </nav>;
}

export function StepActions({ status, children }: { status?: ReactNode; children: ReactNode }) {
  return <div className="fh-step-actions">
    {status && <div className="fh-step-status">{status}</div>}
    <div className="fh-step-buttons">{children}</div>
  </div>;
}

export function DraftButton({ saved = false }: { saved?: boolean }) {
  return <button className={saved ? 'fh-draft is-saved' : 'fh-draft'} type="submit" value="save">{saved ? <><Check />Draft tersimpan</> : 'Simpan draft'}</button>;
}

export function Limits({ title = 'Batasan perhitungan', children }: { title?: string; children: ReactNode }) {
  return <details className="fh-limits"><summary>{title}</summary><div className="fh-limits-body">{children}</div></details>;
}

function Check() { return <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m2.5 6.2 2.3 2.3 4.7-5" /></svg>; }
