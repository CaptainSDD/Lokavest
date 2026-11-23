const COMPLETION_KEY = 'framing.onboarding.v1';

export const ONBOARDING_STEPS = ['lokasi', 'modal', 'simulasi'] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export function stepIndex(value: string | null): number {
  const index = ONBOARDING_STEPS.findIndex((step) => step === value);
  return index < 0 ? 0 : index;
}

export function hasCompletedOnboarding(): boolean {
  try {
    return localStorage.getItem(COMPLETION_KEY) === 'complete';
  } catch {
    return false;
  }
}

export function completeOnboarding(): void {
  try {
    localStorage.setItem(COMPLETION_KEY, 'complete');
  } catch {
    // Continue into the app even when device storage is unavailable.
  }
}
