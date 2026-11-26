import type { BusinessType } from '@framing/scoring';
import { isSalesAssumptions, type SalesAssumptions } from './sales';

export type Coordinate = { lat: number; lng: number };
export function isCoordinate(value: unknown): value is Coordinate {
  return typeof value === 'object' && value !== null && 'lat' in value && 'lng' in value
    && typeof value.lat === 'number' && Number.isFinite(value.lat) && value.lat >= -90 && value.lat <= 90
    && typeof value.lng === 'number' && Number.isFinite(value.lng) && value.lng >= -180 && value.lng <= 180;
}

/** What the location engine reported for this plan's confirmed point. */
export type LocationSignalSnapshot = {
  demandFit: number;
  saturationRatio: number;
  confidence: number;
  score: number;
  scoreRange: [number, number];
  equivalentCompetitors: number;
  facilityCount: number;
  headline: string;
};

export type CostSource = 'contoh' | 'literatur' | 'manual';
export type PlanCostItem = { id: string; label: string; amount: number; defaultAmount: number; source: CostSource; reference?: string };
export type CostAssumptions = { investment: PlanCostItem[]; fixed: PlanCostItem[]; cogsRate: number; defaultCogsRate: number };
export type CapitalAssumptions = { equity: number; loan: number; ratePct: number; tenorMonths: number; horizonMonths: 12 | 18 | 24 };

export type Plan = {
  id: string;
  name: string;
  category: string;
  /** One of the seven engine categories. Absent on drafts made before the category list was fixed. */
  businessType?: BusinessType;
  location: string;
  coordinates?: Coordinate;
  locationConfirmed?: boolean;
  status: 'draft' | 'simulated';
  step: number;
  example?: boolean;
  rent?: number;
  operating?: number;
  sales?: SalesAssumptions;
  signal?: LocationSignalSnapshot;
  costs?: CostAssumptions;
  capital?: CapitalAssumptions;
  /** Fixed per plan so the same inputs always give the same chart. */
  seed?: number;
};

export const examplePlans: Plan[] = [
  { id: 'contoh-kopi', name: 'Kedai Kopi', category: 'Minuman / kedai kopi', businessType: 'beverages', location: 'Tembalang, Semarang', status: 'simulated', step: 6, example: true },
  { id: 'contoh-laundry', name: 'Laundry', category: 'Laundry', businessType: 'laundry', location: 'Banyumanik, Semarang', status: 'draft', step: 4, example: true, rent: 1500000, operating: 2500000 },
];

export function readPlans(key: string): Plan[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is Plan => typeof item === 'object' && item !== null
      && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.category === 'string'
      && typeof item.location === 'string' && (item.status === 'draft' || item.status === 'simulated') && Number.isInteger(item.step)
      && item.step >= 1 && item.step <= 6 && !item.example
      && (item.rent === undefined || (typeof item.rent === 'number' && Number.isFinite(item.rent) && item.rent >= 0))
      && (item.operating === undefined || (typeof item.operating === 'number' && Number.isFinite(item.operating) && item.operating >= 0)))
      .map((item) => ({ ...item, businessType: isBusinessType(item.businessType) ? item.businessType : undefined, signal: isSignal(item.signal) ? item.signal : undefined, costs: isCosts(item.costs) ? item.costs : undefined, capital: isCapital(item.capital) ? item.capital : undefined, seed: Number.isInteger(item.seed) ? item.seed : undefined, coordinates: isCoordinate(item.coordinates) ? item.coordinates : undefined, locationConfirmed: item.locationConfirmed === true && isCoordinate(item.coordinates), sales: isSalesAssumptions(item.sales) ? item.sales : undefined }));
  } catch { return []; }
}

export function writePlans(key: string, plans: Plan[]): boolean {
  try { localStorage.setItem(key, JSON.stringify(plans)); return true; }
  catch { return false; }
}

const BUSINESS_TYPES: readonly string[] = ['beverages', 'food', 'laundry', 'stationery', 'minimarket', 'salon', 'pharmacy'];
export function isBusinessType(value: unknown): value is BusinessType { return typeof value === 'string' && BUSINESS_TYPES.includes(value); }
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
function isSignal(v: unknown): v is LocationSignalSnapshot {
  if (!v || typeof v !== 'object') return false;
  const s = v as LocationSignalSnapshot;
  return finite(s.demandFit) && finite(s.saturationRatio) && finite(s.confidence) && finite(s.score) && finite(s.equivalentCompetitors) && finite(s.facilityCount)
    && Array.isArray(s.scoreRange) && s.scoreRange.length === 2 && s.scoreRange.every(finite) && typeof s.headline === 'string';
}
function isCostItem(v: unknown): v is PlanCostItem {
  if (!v || typeof v !== 'object') return false;
  const i = v as PlanCostItem;
  return typeof i.id === 'string' && typeof i.label === 'string' && finite(i.amount) && i.amount >= 0 && finite(i.defaultAmount) && ['contoh', 'literatur', 'manual'].includes(i.source);
}
export function isCosts(v: unknown): v is CostAssumptions {
  if (!v || typeof v !== 'object') return false;
  const c = v as CostAssumptions;
  return Array.isArray(c.investment) && c.investment.every(isCostItem) && Array.isArray(c.fixed) && c.fixed.every(isCostItem)
    && finite(c.cogsRate) && c.cogsRate >= 0 && c.cogsRate <= 0.95 && finite(c.defaultCogsRate);
}
export function isCapital(v: unknown): v is CapitalAssumptions {
  if (!v || typeof v !== 'object') return false;
  const c = v as CapitalAssumptions;
  return finite(c.equity) && c.equity >= 0 && finite(c.loan) && c.loan >= 0 && finite(c.ratePct) && c.ratePct >= 0 && c.ratePct <= 100
    && Number.isInteger(c.tenorMonths) && c.tenorMonths >= 0 && c.tenorMonths <= 120 && [12, 18, 24].includes(c.horizonMonths);
}
