import type { BusinessType } from '@framing/scoring';
import { isSalesAssumptions, type SalesAssumptions } from './sales';
import { isCostAssumptions, type CostAssumptions } from './costs';
import { isFundingAssumptions, type FundingAssumptions } from './funding';
import type { PlanReview } from './review';
import { isCashSettings, type CashSettings } from './cash-engine';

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
  salesNeedsReview?: boolean;
  signal?: LocationSignalSnapshot;
  costs?: CostAssumptions;
  funding?: FundingAssumptions;
  review?: PlanReview;
  cashSettings?: CashSettings;
  /** Fixed per plan so the same inputs always give the same chart. */
  seed?: number;
  /** Epoch milliseconds of the last save. Absent on plans saved before this field existed. */
  updatedAt?: number;
};

export const examplePlans: Plan[] = [
  { id: 'contoh-kopi', name: 'Kedai Kopi', category: 'Minuman / kedai kopi', businessType: 'beverages', location: 'Tembalang, Semarang', status: 'simulated', step: 6, example: true },
  { id: 'contoh-laundry', name: 'Laundry', category: 'Laundry', businessType: 'laundry', location: 'Banyumanik, Semarang', status: 'draft', step: 4, example: true, rent: 1500000, operating: 2500000 },
];

export function parsePlans(value: unknown): Plan[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Plan => typeof item === 'object' && item !== null
      && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.category === 'string'
      && typeof item.location === 'string' && (item.status === 'draft' || item.status === 'simulated') && Number.isInteger(item.step)
      && item.step >= 1 && item.step <= 6 && !item.example
      && (item.rent === undefined || (typeof item.rent === 'number' && Number.isFinite(item.rent) && item.rent >= 0))
      && (item.operating === undefined || (typeof item.operating === 'number' && Number.isFinite(item.operating) && item.operating >= 0)))
      .map((item) => ({ ...item, businessType: isBusinessType(item.businessType) ? item.businessType : undefined, signal: isSignal(item.signal) ? item.signal : undefined, seed: Number.isInteger(item.seed) ? item.seed : undefined, updatedAt: finite(item.updatedAt) && item.updatedAt >= 0 ? item.updatedAt : undefined, cashSettings: isCashSettings(item.cashSettings) ? item.cashSettings : undefined, coordinates: isCoordinate(item.coordinates) ? item.coordinates : undefined, locationConfirmed: item.locationConfirmed === true && isCoordinate(item.coordinates), sales: isSalesAssumptions(item.sales) ? item.sales : undefined, costs: isCostAssumptions(item.costs) ? item.costs : undefined, funding: isFundingAssumptions(item.funding) ? item.funding.usesLoan ? item.funding : { ownCapital: item.funding.ownCapital, usesLoan: false } : undefined }));
}

export type PlanStore = { plans: Plan[]; pendingDeletes: string[] };

export function readPlanStore(key: string, storage: 'localStorage' | 'sessionStorage' = 'localStorage'): PlanStore {
  try {
    const value: unknown = JSON.parse(globalThis[storage].getItem(key) ?? '[]');
    if (Array.isArray(value)) return { plans: parsePlans(value), pendingDeletes: [] };
    const store = value as Partial<PlanStore> | null;
    return {
      plans: parsePlans(store?.plans),
      pendingDeletes: Array.isArray(store?.pendingDeletes)
        ? store.pendingDeletes.filter((id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id))
        : [],
    };
  } catch { return { plans: [], pendingDeletes: [] }; }
}

export function readPlans(key: string): Plan[] {
  return readPlanStore(key).plans;
}

export function writePlanStore(key: string, store: PlanStore, storage: 'localStorage' | 'sessionStorage' = 'localStorage'): boolean {
  try { globalThis[storage].setItem(key, JSON.stringify(store)); return true; }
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
