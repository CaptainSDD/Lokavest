import type { FinanceNarrative } from '@framing/scoring';
import { expect, it } from 'vitest';
import { simulateCash, type CashInput } from './cash-engine';
import { buildFinanceReportData, financeReportHtml } from './finance-report';
import type { Plan } from './plans';

const input: CashInput = { sales: { price: 20000, customersLow: 10, customersHigh: 14, days: 20, source: 'manual' }, costs: { equipment: 1000000, renovation: 0, deposit: 0, hpp: 5000, rent: 500000, wages: 0, utilities: 0, internet: 0, other: 0, source: 'example' }, funding: { ownCapital: 2000000, usesLoan: false } };
const settings = { months: 12 as const, salesChange: 0, seed: 42, priceChange: 0, fixedChange: 0 };
const plan = { id: 'x', name: 'Kopi <Test>', category: 'Minuman / kedai kopi', location: 'Tembalang', status: 'simulated', step: 6 } as Plan;
const build = (i: CashInput, shown: FinanceNarrative | null = null) => buildFinanceReportData({ plan, input: i, settings, result: simulateCash(i, settings, 200), shown });

it('contains every required section, escapes names and labels the template honestly', () => {
  const html = financeReportHtml(build(input));
  for (const text of ['Balik modal', 'Pembeli minimal supaya tidak rugi', 'Risiko uang habis', 'Untung dibanding biaya buka', 'Bagian untung dari penjualan', 'Batas aman penjualan turun', 'Kalau keadaan memburuk', 'bukan AI', 'estimasi', 'Berawal dari angka sementara', 'Kopi &lt;Test&gt;']) expect(html).toContain(text);
  expect(html).not.toContain('Kopi <Test>');
  expect(html).not.toContain('Penjelasan AI');
  expect(html).toContain('Tidak tersedia'); // no location signal on this plan
  expect(html).toContain('<strong class="key">'); // narrative key phrases are bold
  expect(html).not.toContain('**');
});

it('reports an AI explanation only when its numbers match the current scenario', () => {
  const { narrative } = build(input);
  expect(narrative).not.toBeNull();
  const written = { ...narrative!.narrative, generatedBy: 'ai' as const };
  expect(financeReportHtml(build(input, written))).toContain('Penjelasan ditulis AI');
  const altered = { ...input, sales: { ...input.sales, customersLow: 1, customersHigh: 3 } };
  expect(financeReportHtml(build(altered, written))).not.toContain('Penjelasan ditulis AI');
});

it('prints the explanation in the report and falls back to the template for an unsafe AI text', () => {
  const { narrative } = build(input);
  const base = narrative!.narrative;
  expect(financeReportHtml(build(input))).toContain('Artinya untukmu');
  const forged = { ...base, generatedBy: 'ai' as const, explanation: 'Risiko uang habis hanya 5%, jadi usaha ini aman sekali untuk dijalankan.' };
  const html = financeReportHtml(build(input, forged));
  expect(html).not.toContain('aman sekali');
  expect(html).not.toContain('Penjelasan ditulis AI');
});

it('prints Tidak tersedia, not 0, when a metric cannot be computed', () => {
  const noInvestment = { ...input, costs: { ...input.costs, equipment: 0 }, funding: { ownCapital: 0, usesLoan: false } as const };
  const html = financeReportHtml(build(noInvestment));
  expect(html).toContain('Tidak tersedia');
});

it('includes a before and after break-even threshold for all three presets in the printed report', () => {
  const html = financeReportHtml(build(input));
  expect(html.match(/<li><span>Pembeli minimal supaya tidak rugi<\/span>/g)).toHaveLength(3);
  expect(html).toContain('2 pembeli/hari \u2192 2 pembeli/hari');
});
