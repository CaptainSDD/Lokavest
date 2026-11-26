/** Level monthly instalment of an annuity loan. 0 when there is no loan. */
export function monthlyInstallment(principal: number, annualRatePct: number, tenorMonths: number): number {
  if (principal <= 0 || tenorMonths <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / tenorMonths;
  return (principal * r) / (1 - Math.pow(1 + r, -tenorMonths));
}

export function totalInterest(principal: number, annualRatePct: number, tenorMonths: number): number {
  if (principal <= 0 || tenorMonths <= 0) return 0;
  return monthlyInstallment(principal, annualRatePct, tenorMonths) * tenorMonths - principal;
}
