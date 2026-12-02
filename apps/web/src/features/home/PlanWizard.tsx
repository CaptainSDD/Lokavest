import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import type { Plan } from './plans';

const LocationStep = lazy(() => import('./LocationStep'));
const SalesStep = lazy(() => import('./SalesStep'));
const CostsStep = lazy(() => import('./CostsStep'));
const FundingStep = lazy(() => import('./FundingStep'));
const ReviewStep = lazy(() => import('./ReviewStep'));
const editors = {
  penjualan: SalesStep,
  biaya: CostsStep,
  modal: FundingStep,
  tinjau: ReviewStep,
  simulasi: lazy(() => import('./CashSimulation')),
};

type Step = 'lokasi' | keyof typeof editors;

export function isPlanStep(step: string | undefined): step is Step {
  return step === 'lokasi' || (step !== undefined && Object.hasOwn(editors, step));
}

export function PlanWizard({ step, plan, onSave, onSignal, actions, mapDock, resultDock, onRequireSignIn, guestIdentityPath }: {
  step: Step;
  plan: Plan;
  onSave: (plan: Plan) => boolean;
  onSignal: (patch: (plan: Plan) => Plan | null) => boolean;
  actions: ReactNode;
  mapDock: HTMLElement | null;
  resultDock?: HTMLElement | null;
  onRequireSignIn?: () => void;
  guestIdentityPath?: string;
}) {
  // Fetch the next step while the location is chosen, so the panel has something to grow into.
  // Fetch the following step in the background, so the result cards can carry over instead of waiting for it.
  useEffect(() => { void ({ lokasi: () => import('./SalesStep'), penjualan: () => import('./CostsStep'), biaya: () => import('./FundingStep'), modal: () => import('./ReviewStep') } as Record<string, (() => Promise<unknown>) | undefined>)[step]?.(); }, [step]);
  if (step === 'lokasi') return <Suspense fallback={<p role="status">Menyiapkan pilihan lokasi…</p>}>
    <LocationStep key={plan.id} plan={plan} onConfirm={onSave} onSignal={onSignal} mapDock={mapDock} onRequireSignIn={onRequireSignIn} guestIdentityPath={guestIdentityPath} />
    {actions}
  </Suspense>;

  const Editor = editors[step];
  return <Suspense fallback={<p className="fh-step-loading" role="status">Menyiapkan langkah rencana…</p>}>
    {step === 'penjualan' ? <SalesStep key={plan.id} plan={plan} onSave={onSave} resultDock={resultDock} />
      : step === 'biaya' ? <CostsStep key={plan.id} plan={plan} onSave={onSave} resultDock={resultDock} />
        : step === 'modal' ? <FundingStep key={plan.id} plan={plan} onSave={onSave} resultDock={resultDock} />
          : step === 'tinjau' ? <ReviewStep key={plan.id} plan={plan} onSave={onSave} resultDock={resultDock} />
            : <Editor key={plan.id} plan={plan} onSave={onSave} />}
    {actions}
  </Suspense>;
}
