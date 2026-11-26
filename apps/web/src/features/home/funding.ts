export type FundingAssumptions = { ownCapital: number } & (
  | { usesLoan: false }
  | { usesLoan: true; principal: number; annualRate: number; months: number }
);

export function isFundingAssumptions(value: unknown): value is FundingAssumptions {
  if (!value || typeof value !== 'object') return false;
  const f = value as FundingAssumptions;
  if (!Number.isInteger(f.ownCapital) || f.ownCapital < 0 || f.ownCapital > 1_000_000_000_000) return false;
  if (f.usesLoan === false) return true;
  return f.usesLoan === true && Number.isInteger(f.principal) && f.principal >= 1 && f.principal <= 1_000_000_000_000
    && Number.isFinite(f.annualRate) && f.annualRate >= 0 && f.annualRate <= 100
    && Math.abs(f.annualRate * 100 - Math.round(f.annualRate * 100)) < 1e-7
    && Number.isInteger(f.months) && f.months >= 1 && f.months <= 360;
}

export function fundingSummary(funding: FundingAssumptions, investment: number) {
  const principal = funding.usesLoan ? funding.principal : 0;
  const total = funding.ownCapital + principal;
  let installment = 0, totalRepayment = 0;
  if (funding.usesLoan) {
    const rate = funding.annualRate / 1200;
    installment = rate === 0 ? principal / funding.months : principal * rate / -Math.expm1(-funding.months * Math.log1p(rate));
    totalRepayment = installment * funding.months;
  }
  return { total, investment, remainder: total - investment, installment, totalRepayment, interest: Math.max(0, totalRepayment - principal) };
}
