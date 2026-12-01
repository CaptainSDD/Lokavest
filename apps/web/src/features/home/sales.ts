export const salesKeys = ['price', 'customersLow', 'customersHigh', 'days'] as const;
export type SalesKey = typeof salesKeys[number];
type SalesDefault = { value: number; source: 'example' | 'lokasi' };

export type SalesAssumptions = {
  price: number;
  customersLow: number;
  customersHigh: number;
  days: number;
  source: 'manual' | 'example' | 'lokasi';
  /** Months to steady-state sales; set when the range came from the location model. */
  rampMonths?: number;
  defaults?: Partial<Record<SalesKey, SalesDefault>>;
};

export function isSalesAssumptions(value: unknown): value is SalesAssumptions {
  if (!value || typeof value !== 'object') return false;
  const s = value as SalesAssumptions;
  const defaults = s.defaults;
  return (defaults === undefined || (defaults !== null && typeof defaults === 'object'
    && Object.entries(defaults).every(([key, entry]) => salesKeys.includes(key as SalesKey)
      && entry && Number.isInteger(entry.value) && entry.value >= 0 && (entry.source === 'example' || entry.source === 'lokasi'))))
    && Number.isInteger(s.price) && s.price > 0 && s.price <= 1_000_000_000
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

export function salesSource(sales: SalesAssumptions, key: SalesKey): string {
  const baseline = sales.defaults?.[key];
  if (!baseline) {
    if (!sales.defaults && sales.source === 'example') return 'Berawal dari angka sementara';
    if (!sales.defaults && sales.source === 'lokasi' && (key === 'customersLow' || key === 'customersHigh')) return 'Dari analisis lokasi';
    return 'Manual';
  }
  const location = baseline.source === 'lokasi';
  if (sales[key] === baseline.value) return location ? 'Dari analisis lokasi' : 'Angka sementara (bukan data pasar)';
  return location ? 'Manual (diubah dari lokasi)' : 'Manual (diubah dari angka sementara)';
}
