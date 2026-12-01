import { validateFinanceInput } from '@framing/scoring';
import { CASH_SEED, toFinanceInput, type CashInput } from './cash-engine';
import { shortAmount } from './ShortfallCard';

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);

/**
 * Why a complete plan still cannot be simulated, in the words the form uses. Runs the engine's own checks only
 * (no simulation), so the review step can refuse before the result page is ever opened.
 */
export function planIssues(input: CashInput): string[] {
  const finance = toFinanceInput(input, { months: 24, salesChange: 0, seed: CASH_SEED }, 1);
  return validateFinanceInput(finance).map((issue) => {
    if (issue.startsWith('HPP')) return `Biaya bahan per pembeli terlalu besar. Paling banyak ${money(Math.floor(finance.price * .95))}, yaitu 95% dari rata-rata nilai pembelian. Ubah di tahap Biaya.`;
    if (issue.startsWith('Modal kurang')) return `Uang masih kurang ${shortAmount(finance.initialInvestment - finance.equity - finance.loanPrincipal)}. Ubah di tahap Modal atau Biaya.`;
    return issue;
  });
}
