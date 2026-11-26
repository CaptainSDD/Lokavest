import type { BusinessType } from '../types.js';
import type { CategoryTemplate, CostItem } from './types.js';

// Every figure below is `contoh`: an illustrative Semarang-scale starting point
// with no cited source. Replace an item's source with `literatur` + `reference`
// only when a real citation exists; the UI shows the label either way.

const c = (id: string, label: string, amount: number): CostItem => ({ id, label, amount, source: 'contoh' });

export const CATEGORY_TEMPLATES: Record<BusinessType, CategoryTemplate> = {
  beverages: {
    businessType: 'beverages',
    label: 'Minuman / kedai kopi',
    price: 22_000,
    cogsRate: 0.38,
    daysPerMonth: 28,
    capacityPerDay: 90,
    baseRampMonths: 4,
    investment: [
      c('equipment', 'Mesin kopi, grinder, dan peralatan bar', 18_000_000),
      c('fitout', 'Renovasi dan furnitur', 12_000_000),
      c('deposit', 'Sewa dibayar di muka (6 bulan)', 12_000_000),
      c('stock', 'Stok awal bahan', 3_000_000),
      c('permit', 'Perizinan dan promosi pembukaan', 2_000_000),
    ],
    fixed: [c('rent', 'Sewa tempat', 2_000_000), c('staff', 'Gaji karyawan', 3_600_000), c('utility', 'Listrik, air, internet', 900_000), c('other', 'Lain-lain', 500_000)],
  },
  food: {
    businessType: 'food',
    label: 'Warung makan / makanan cepat saji',
    price: 20_000,
    cogsRate: 0.45,
    daysPerMonth: 28,
    capacityPerDay: 100,
    baseRampMonths: 3,
    investment: [
      c('equipment', 'Kompor, etalase, dan peralatan dapur', 10_000_000),
      c('fitout', 'Renovasi dan meja kursi', 8_000_000),
      c('deposit', 'Sewa dibayar di muka (6 bulan)', 9_000_000),
      c('stock', 'Stok awal bahan', 3_000_000),
      c('permit', 'Perizinan dan promosi pembukaan', 1_500_000),
    ],
    fixed: [c('rent', 'Sewa tempat', 1_500_000), c('staff', 'Gaji karyawan', 3_000_000), c('utility', 'Listrik, air, gas', 800_000), c('other', 'Lain-lain', 400_000)],
  },
  laundry: {
    businessType: 'laundry',
    label: 'Laundry',
    price: 35_000,
    cogsRate: 0.2,
    daysPerMonth: 28,
    capacityPerDay: 35,
    baseRampMonths: 5,
    investment: [
      c('equipment', 'Mesin cuci, pengering, dan setrika', 30_000_000),
      c('fitout', 'Renovasi dan rak', 5_000_000),
      c('deposit', 'Sewa dibayar di muka (6 bulan)', 9_000_000),
      c('stock', 'Deterjen dan pewangi awal', 1_000_000),
      c('permit', 'Perizinan dan promosi pembukaan', 1_500_000),
    ],
    fixed: [c('rent', 'Sewa tempat', 1_500_000), c('staff', 'Gaji karyawan', 2_400_000), c('utility', 'Listrik, air', 1_200_000), c('other', 'Lain-lain', 400_000)],
  },
  stationery: {
    businessType: 'stationery',
    label: 'Fotokopi / percetakan / ATK',
    price: 15_000,
    cogsRate: 0.55,
    daysPerMonth: 26,
    capacityPerDay: 70,
    baseRampMonths: 4,
    investment: [
      c('equipment', 'Mesin fotokopi dan printer', 22_000_000),
      c('fitout', 'Etalase dan rak ATK', 4_000_000),
      c('deposit', 'Sewa dibayar di muka (6 bulan)', 9_000_000),
      c('stock', 'Stok awal ATK dan kertas', 6_000_000),
      c('permit', 'Perizinan dan promosi pembukaan', 1_000_000),
    ],
    fixed: [c('rent', 'Sewa tempat', 1_500_000), c('staff', 'Gaji karyawan', 2_400_000), c('utility', 'Listrik, internet', 600_000), c('other', 'Servis mesin dan lain-lain', 500_000)],
  },
  minimarket: {
    businessType: 'minimarket',
    label: 'Minimarket',
    price: 35_000,
    cogsRate: 0.8,
    daysPerMonth: 30,
    capacityPerDay: 150,
    baseRampMonths: 6,
    investment: [
      c('equipment', 'Rak, kasir, dan pendingin', 35_000_000),
      c('fitout', 'Renovasi dan penataan', 10_000_000),
      c('deposit', 'Sewa dibayar di muka (12 bulan)', 36_000_000),
      c('stock', 'Stok awal barang', 50_000_000),
      c('permit', 'Perizinan dan promosi pembukaan', 3_000_000),
    ],
    fixed: [c('rent', 'Sewa tempat', 3_000_000), c('staff', 'Gaji karyawan', 5_400_000), c('utility', 'Listrik, air, internet', 2_000_000), c('other', 'Lain-lain', 800_000)],
  },
  salon: {
    businessType: 'salon',
    label: 'Salon / barbershop',
    price: 60_000,
    cogsRate: 0.15,
    daysPerMonth: 28,
    capacityPerDay: 18,
    baseRampMonths: 5,
    investment: [
      c('equipment', 'Kursi, cermin, dan alat potong/rias', 12_000_000),
      c('fitout', 'Renovasi dan dekorasi', 8_000_000),
      c('deposit', 'Sewa dibayar di muka (6 bulan)', 9_000_000),
      c('stock', 'Produk dan bahan awal', 2_500_000),
      c('permit', 'Perizinan dan promosi pembukaan', 1_500_000),
    ],
    fixed: [c('rent', 'Sewa tempat', 1_500_000), c('staff', 'Gaji/bagi hasil kapster', 3_000_000), c('utility', 'Listrik, air', 700_000), c('other', 'Lain-lain', 400_000)],
  },
  pharmacy: {
    businessType: 'pharmacy',
    label: 'Apotek',
    price: 60_000,
    cogsRate: 0.72,
    daysPerMonth: 30,
    capacityPerDay: 60,
    baseRampMonths: 7,
    investment: [
      c('equipment', 'Rak obat, pendingin, dan kasir', 20_000_000),
      c('fitout', 'Renovasi dan penataan', 10_000_000),
      c('deposit', 'Sewa dibayar di muka (12 bulan)', 36_000_000),
      c('stock', 'Stok awal obat', 40_000_000),
      c('permit', 'Perizinan (SIA, apoteker) dan pembukaan', 8_000_000),
    ],
    fixed: [c('rent', 'Sewa tempat', 3_000_000), c('staff', 'Gaji apoteker dan asisten', 7_000_000), c('utility', 'Listrik, internet', 900_000), c('other', 'Lain-lain', 700_000)],
  },
};

/** Demand-to-customers model. All values are simulation assumptions, not measured. */
export const DEMAND_MODEL = {
  /** Share left = 1 / (1 + k × saturation ratio), floored. */
  competitionK: 0.3,
  minShare: 0.35,
  /** Extra ramp-up months per unit of saturation ratio (ratio capped at 2). */
  rampMonthsPerSaturation: 1.5,
  /** Half-width of the customer band: base + perMissingConfidencePoint × (100 − confidence), capped. */
  bandBase: 0.2,
  bandPerMissingConfidencePoint: 0.004,
  bandMax: 0.6,
} as const;

/** Monte Carlo noise. Level is drawn once per run, so uncertainty does not average away over months. */
export const MONTE_CARLO = {
  monthlyNoiseSd: 0.08,
  priceSd: 0.05,
  /** Share of steady-state sales reached in month 1 when ramp-up applies. */
  rampStart: 0.4,
  defaultRuns: 1000,
  defaultSeed: 20261130,
  /** Fewer runs while a slider is being dragged. */
  previewRuns: 200,
} as const;

export const STRESS_PRESETS = [
  { id: 'sales-30', label: 'Penjualan turun 30%', shocks: { sales: 0.7 } },
  { id: 'fixed-20', label: 'Biaya tetap naik 20%', shocks: { fixedCost: 1.2 } },
  { id: 'ramp-3', label: 'Ramp-up lebih lambat 3 bulan', shocks: { extraRampMonths: 3 } },
] as const;

export const SENSITIVITY_STEP = 0.2;
