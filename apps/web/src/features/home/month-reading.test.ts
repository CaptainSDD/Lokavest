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
  expect(html).toContain('Uangnya sudah habis, perlu tambahan sekitar Rp40.');
  expect(html).toContain('Masih sama seperti saat buka.');
  expect(html).toContain('Bertambah Rp150 sejak buka.');
  expect(html).not.toContain('cicilan');
  expect(html).toContain('bukan batas paling buruk atau paling baik');
});

it('keeps opening day simple: no changes or odds before anything has been sold', () => {
  const html = render(0, { p10: 100, p50: 100, p90: 100 });
  expect(html).toContain('hari pertama buka');
  expect(html).not.toContain('sejak buka');
  expect(html).not.toContain('10 dari 100');
});
