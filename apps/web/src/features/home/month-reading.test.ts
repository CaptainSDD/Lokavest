import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import MonthReading from './MonthReading';

const money = (value: number) => `Rp${value}`;
const render = (month: number, values: { p10: number; p50: number; p90: number }) =>
  renderToStaticMarkup(createElement(MonthReading, { month, values: { month, ...values }, openingCash: 100, hasInstallment: false, money }));

it('says how each outcome moved since opening day, and when the money has run out', () => {
  const html = render(10, { p10: -40, p50: 100, p90: 250 });
  expect(html).toContain('akhir bulan ke-10');
  expect(html).toContain('Saldo habis, perlu tambahan dana sekitar Rp40');
  expect(html).toContain('Sama dengan saldo awal');
  expect(html).toContain('Naik Rp150 dari saldo awal');
  expect(html).not.toContain('angsuran');
  expect(html).toContain('bukan batas terendah atau tertinggi');
});

it('keeps opening day simple: no changes or odds before anything has been sold', () => {
  const html = render(0, { p10: 100, p50: 100, p90: 100 });
  expect(html).toContain('saldo awal');
  expect(html).not.toContain('sejak usaha dibuka');
  expect(html).not.toContain('10 dari 100');
});
