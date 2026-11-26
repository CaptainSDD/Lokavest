import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import FinanceSteps from './FinanceSteps';
import ResultsView from './ResultsView';
import { defaultCapital, defaultCosts } from './finance-plan';
import type { Plan } from './plans';

const costs = defaultCosts('laundry');
const plan: Plan = {
  id: 'p1', name: 'Laundry Tembalang', category: 'Laundry', businessType: 'laundry', location: 'Tembalang, Semarang',
  status: 'simulated', step: 6, locationConfirmed: true, coordinates: { lat: -7.05, lng: 110.44 },
  sales: { price: 35_000, customersLow: 20, customersHigh: 40, days: 28, source: 'lokasi', rampMonths: 5 },
  signal: { demandFit: 72, saturationRatio: 0.6, confidence: 55, score: 68, scoreRange: [58, 78], equivalentCompetitors: 2.4, facilityCount: 120, headline: 'x' },
  costs, capital: { ...defaultCapital(costs), equity: 30_000_000, loan: 20_000_000, tenorMonths: 12 },
};

function render(el: ReturnType<typeof createElement>): string {
  const client = new QueryClient();
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, null, el)));
}
const noop = () => true;

describe('results page', () => {
  const html = render(createElement(ResultsView, { plan, plans: [plan], mode: 'hasil', onSave: noop }));
  it('shows the chart, three scenarios, the metrics and the stress tests', () => {
    expect(html).toContain('Proyeksi kas 18 bulan');
    expect(html).toContain('class="fr-median"');
    expect(html).toContain('Peluang kas habis');
    expect(html).toContain('Titik impas');
    expect(html).toContain('Penjualan turun 30%');
    expect(html).toContain('type="range"');
    expect(html).toContain('Unduh ringkasan PDF');
  });
  it('flags thin location data and reads the plan loan as an instalment', () => {
    expect(html).toContain('Data lokasi terbatas');
    expect(html).toContain('Angsuran');
  });
  it('says so when there is no location data', () => {
    const bare = render(createElement(ResultsView, { plan: { ...plan, signal: undefined }, plans: [plan], mode: 'hasil', onSave: noop }));
    expect(bare).toContain('Tanpa data lokasi');
  });
  it('refuses to simulate an incomplete plan and says what is missing', () => {
    const out = render(createElement(ResultsView, { plan: { ...plan, capital: undefined }, plans: [], mode: 'hasil', onSave: noop }));
    expect(out).toContain('Simulasi belum bisa dijalankan');
    expect(out).toContain('modal dan pinjaman');
  });
  it('offers to duplicate a plan when there is nothing to compare with', () => {
    const out = render(createElement(ResultsView, { plan, plans: [plan], mode: 'bandingkan', onSave: noop }));
    expect(out).toContain('Salin rencana ini untuk lokasi lain');
  });
});

describe('cost, capital and review steps', () => {
  it('labels every cost row as example and offers a manual override', () => {
    const out = render(createElement(FinanceSteps, { plan: { ...plan, costs: undefined, status: 'draft', step: 4 }, step: 'biaya', onSave: noop }));
    expect(out).toContain('contoh');
    expect(out).toContain('Total investasi awal');
    expect(out).toContain('HPP');
  });
  it('shows loan instalment and flags a shortfall', () => {
    const ok = render(createElement(FinanceSteps, { plan, step: 'modal', onSave: noop }));
    expect(ok).toContain('Angsuran per bulan');
    const short = render(createElement(FinanceSteps, { plan: { ...plan, capital: { ...plan.capital!, equity: 1_000_000, loan: 0, tenorMonths: 0 } }, step: 'modal', onSave: noop }));
    expect(short).toContain('Kekurangan');
    expect(short).toContain('Tutup selisih dengan pinjaman');
  });
  it('shows where each assumption came from before simulating', () => {
    const out = render(createElement(FinanceSteps, { plan, step: 'tinjau', onSave: noop }));
    expect(out).toContain('dari analisis lokasi');
    expect(out).toContain('Jalankan simulasi');
  });
  it('asks for a category on an old draft that has none', () => {
    const out = render(createElement(FinanceSteps, { plan: { ...plan, businessType: undefined }, step: 'biaya', onSave: noop }));
    expect(out).toContain('Pilih jenis usaha');
  });
});
