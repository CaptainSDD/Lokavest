import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import heroMap from './hero-map.json';
import { fitScale, pinFrame, type HeroMapData } from './HeroMap';
import { demoState, minusLabel, simulateExample } from './PixelSim';
import { SiteLanding } from './SiteLanding';

const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(SiteLanding)));

describe('landing', () => {
  it('has a section for every navbar anchor', () => {
    for (const id of ['beranda', 'cara-kerja', 'coba', 'fitur', 'istilah', 'tanya']) {
      expect(html).toContain(`id="${id}"`);
    }
    for (const id of ['cara-kerja', 'coba', 'fitur', 'istilah', 'tanya']) expect(html).toContain(`href="#${id}"`);
  });
  it('leads with the example and offers a stable account link', () => {
    expect(html).toMatch(/class="lv-sign-in"[^>]*href="\/login"[^>]*>Masuk<\/a>/);
    expect(html).toContain('href="#coba">Coba contoh');
    expect(html).toMatch(/href="\/mulai\/rencana"[^>]*>Mulai rencana usaha/);
    expect(html).not.toContain('type="password"');
  });
  it('keeps animated text readable for screen readers', () => {
    expect(html).toContain('<span class="sr-only">36.613</span>');
  });
  it('marks the example and cites the one statistic it shows', () => {
    expect(html).toContain('CONTOH · LAUNDRY KILOAN');
    expect(html).toContain('Si UMI');
  });
});

describe('footer', () => {
  it('shows only the short copyright, without the old note or city', () => {
    expect(html).toContain('© 2026 Lokavest');
    expect(html).not.toContain('Kota Semarang</p>');
    expect(html).not.toContain('bukan jaminan untung');
  });
});

describe('hero map data', () => {
  const data = heroMap as HeroMapData;
  const seg = data.seg;
  it('has one reachable pin per business category', () => {
    expect(data.pins.map((p) => p.id).sort()).toEqual(['beverages', 'food', 'laundry', 'minimarket', 'pharmacy', 'salon', 'stationery']);
    expect(data.pins.every((p) => p.d > 0 && Math.hypot(p.x, p.y) < data.radius)).toBe(true);
    expect(data.pins.map((p) => p.d)).toEqual([...data.pins.map((p) => p.d)].sort((a, b) => a - b));
  });
  it('orders road segments by search distance, unreachable last, so the search draws as a prefix', () => {
    expect(seg.length % 7).toBe(0);
    let last = -1, unreachable = false;
    for (let i = 0; i < seg.length; i += 7) {
      const d0 = seg[i + 4]!, d1 = seg[i + 5]!;
      if (d0 < 0) { unreachable = true; continue; }
      expect(unreachable).toBe(false);
      expect(d0).toBeGreaterThanOrEqual(last);
      expect(d1 === -1 || d1 >= d0).toBe(true);
      last = d0;
    }
  });
  it('frames every pin on screen without zooming out too far', () => {
    const f = pinFrame(data.pins);
    const s = fitScale(1440, 844, f.hx, f.hy);
    for (const p of data.pins) {
      expect(Math.abs(p.x - f.cx) * s).toBeLessThanOrEqual(720 - 115);
      expect(Math.abs(p.y - f.cy) * s).toBeLessThanOrEqual(422 - 84);
    }
    expect(s).toBeGreaterThan(0.3); // ≈ 1.4 km from the centre to the top edge at most
  });
  it('spreads the pins so their labels do not overlap at the final zoom', () => {
    const f = pinFrame(data.pins);
    const s = fitScale(1440, 844, f.hx, f.hy);
    for (const a of data.pins) for (const b of data.pins) {
      if (a === b) continue;
      const apart = Math.abs(a.x - b.x) * s >= 240 || Math.abs(a.y - b.y) * s >= 88;
      expect(apart, `${a.id} vs ${b.id}`).toBe(true);
    }
  });
  it('draws roads well beyond the searched area, so no screen edge is empty', () => {
    expect(data.radius).toBeGreaterThanOrEqual(3000);
    expect(data.far.length).toBeGreaterThan(0);
  });
});

describe('example simulation hover card', () => {
  it('says plainly whether cash is below zero', () => {
    expect(minusLabel({ month: 1, p10: 1, p50: 2, p90: 3 })).toBe('Tidak');
    expect(minusLabel({ month: 1, p10: -1, p50: 2, p90: 3 })).toBe('Mungkin, di kondisi berat');
    expect(minusLabel({ month: 1, p10: -3, p50: -1, p90: 3 })).toBe('Ya, di kondisi tengah');
  });
  it('keeps the demo inside the slider ranges', () => {
    for (let k = 0; k < 400; k++) {
      const s = demoState(k);
      expect(s.customers).toBeGreaterThanOrEqual(4); expect(s.customers).toBeLessThanOrEqual(40);
      expect(s.price).toBeGreaterThanOrEqual(15_000); expect(s.price).toBeLessThanOrEqual(60_000);
      expect(s.capital).toBeGreaterThanOrEqual(20_000_000); expect(s.capital).toBeLessThanOrEqual(60_000_000);
    }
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
