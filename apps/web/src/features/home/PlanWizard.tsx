import { lazy, Suspense, type ReactNode } from 'react';
import type { Plan } from './plans';

const LocationStep = lazy(() => import('./LocationStep'));
const editors = {
  penjualan: lazy(() => import('./SalesStep')),
  biaya: lazy(() => import('./CostsStep')),
  modal: lazy(() => import('./FundingStep')),
  tinjau: lazy(() => import('./ReviewStep')),
  simulasi: lazy(() => import('./CashSimulation')),
};

type Step = 'lokasi' | keyof typeof editors;

export function isPlanStep(step: string | undefined): step is Step {
  return step === 'lokasi' || (step !== undefined && Object.hasOwn(editors, step));
}

export function PlanWizard({ step, plan, onSave, onSignal, actions, mapDock, onRequireSignIn, guestIdentityPath }: {
  step: Step;
  plan: Plan;
  onSave: (plan: Plan) => boolean;
  onSignal: (patch: (plan: Plan) => Plan | null) => boolean;
  actions: ReactNode;
  mapDock: HTMLElement | null;
  onRequireSignIn?: () => void;
  guestIdentityPath?: string;
}) {
  if (step === 'lokasi') return <Suspense fallback={<p role="status">Menyiapkan pilihan lokasi…</p>}>
    <LocationStep key={plan.id} plan={plan} onConfirm={onSave} onSignal={onSignal} mapDock={mapDock} onRequireSignIn={onRequireSignIn} guestIdentityPath={guestIdentityPath} />
    {actions}
  </Suspense>;

  const Editor = editors[step];
  return <Suspense fallback={<p role="status">Menyiapkan langkah rencana…</p>}>
    <Editor key={plan.id} plan={plan} onSave={onSave} />
    {actions}
  </Suspense>;
}
