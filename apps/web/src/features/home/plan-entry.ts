export const newPlanEntry = '/mulai/rencana';
export const guestPlanKey = 'framing.plans.v1:guest';

export function planEntryLocation(id: string) {
  return `${newPlanEntry}/${id}/lokasi`;
}

export function requestedPlanId(search: string) {
  const id = new URLSearchParams(search).get('rencana');
  return id && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id) ? id : null;
}
