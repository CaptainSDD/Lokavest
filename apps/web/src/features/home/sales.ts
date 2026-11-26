export type SalesAssumptions = {
  price: number;
  customersLow: number;
  customersHigh: number;
  days: number;
  source: 'manual' | 'example' | 'lokasi';
  /** Months to steady-state sales; set when the range came from the location model. */
  rampMonths?: number;
};

export function isSalesAssumptions(value: unknown): value is SalesAssumptions {
  if (!value || typeof value !== 'object') return false;
  const s = value as SalesAssumptions;
  return Number.isInteger(s.price) && s.price > 0 && s.price <= 1_000_000_000
    && Number.isInteger(s.customersLow) && s.customersLow >= 0
    && Number.isInteger(s.customersHigh) && s.customersHigh >= s.customersLow && s.customersHigh <= 100_000
    && Number.isInteger(s.days) && s.days >= 1 && s.days <= 31
    && (s.source === 'manual' || s.source === 'example' || s.source === 'lokasi')
    && (s.rampMonths === undefined || (Number.isInteger(s.rampMonths) && s.rampMonths >= 0 && s.rampMonths <= 24));
}

export function monthlyRevenue(sales: SalesAssumptions) {
  return { low: sales.price * sales.customersLow * sales.days, high: sales.price * sales.customersHigh * sales.days };
}

// Illustrative starting points only; not evidence of demand or category benchmarks.
export function exampleSales(category: string): SalesAssumptions {
  const price = category === 'Jasa laundry' ? 30_000 : category === 'Toko retail' ? 35_000 : category === 'Jasa lainnya' ? 50_000 : 20_000;
  return { price, customersLow: 10, customersHigh: 30, days: 26, source: 'example' };
}
