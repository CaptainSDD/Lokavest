import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { simulateExample } from './PixelSim';
import { SiteLanding } from './SiteLanding';

const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(SiteLanding)));

describe('landing', () => {
  it('has a section for every navbar anchor', () => {
    for (const id of ['beranda', 'cara-kerja', 'coba', 'fitur', 'istilah', 'tanya']) {
      expect(html).toContain(`id="${id}"`);
    }
    for (const id of ['cara-kerja', 'coba', 'fitur', 'istilah', 'tanya']) expect(html).toContain(`href="#${id}"`);
  });
  it('starts the auth button on Masuk and never asks for login to read the page', () => {
    expect(html).toContain('href="/login"');
    expect(html).toContain('MASUK');
    expect(html).not.toContain('type="password"');
  });
  it('keeps animated text readable for screen readers', () => {
    expect(html).toContain('<span class="sr-only">MULAI</span>');
    expect(html).toContain('<span class="sr-only">36.613</span>');
  });
  it('marks the example and cites the one statistic it shows', () => {
    expect(html).toContain('CONTOH · LAUNDRY KILOAN');
    expect(html).toContain('Si UMI');
  });
});

describe('example simulation', () => {
  it('pays back sooner and runs out of cash less with more customers', () => {
    const quiet = simulateExample(8, 30_000, 30_000_000);
    const busy = simulateExample(30, 30_000, 30_000_000);
    expect(busy.depletedProbability).toBeLessThanOrEqual(quiet.depletedProbability);
    expect(busy.months[12]!.p50).toBeGreaterThan(quiet.months[12]!.p50);
    expect(busy.medianPayback ?? 99).toBeLessThanOrEqual(quiet.medianPayback ?? 99);
  });
  it('is deterministic for the same sliders', () => {
    expect(simulateExample(20, 30_000, 30_000_000)).toEqual(simulateExample(20, 30_000, 30_000_000));
  });
});
