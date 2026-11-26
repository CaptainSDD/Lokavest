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

export type Plan = {
  id: string;
  name: string;
  category: string;
  location: string;
  coordinates?: Coordinate;
  locationConfirmed?: boolean;
  status: 'draft' | 'simulated';
  step: number;
  example?: boolean;
  rent?: number;
  operating?: number;
  sales?: SalesAssumptions;
  costs?: CostAssumptions;
  funding?: FundingAssumptions;
  review?: PlanReview;
  cashSettings?: CashSettings;
};

export const examplePlans: Plan[] = [
  { id: 'contoh-kopi', name: 'Kedai Kopi', category: 'Makanan & minuman', location: 'Lowokwaru, Malang', status: 'simulated', step: 6, example: true },
  { id: 'contoh-laundry', name: 'Laundry', category: 'Jasa laundry', location: 'Blimbing, Malang', status: 'draft', step: 4, example: true, rent: 1500000, operating: 2500000 },
];

export function readPlans(key: string): Plan[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is Plan => typeof item === 'object' && item !== null
      && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.category === 'string'
      && typeof item.location === 'string' && item.status === 'draft' && Number.isInteger(item.step)
      && item.step >= 1 && item.step <= 6 && !item.example
      && (item.rent === undefined || (typeof item.rent === 'number' && Number.isFinite(item.rent) && item.rent >= 0))
      && (item.operating === undefined || (typeof item.operating === 'number' && Number.isFinite(item.operating) && item.operating >= 0)))
      .map((item) => ({ ...item, cashSettings: isCashSettings(item.cashSettings) ? item.cashSettings : undefined, coordinates: isCoordinate(item.coordinates) ? item.coordinates : undefined, locationConfirmed: item.locationConfirmed === true && isCoordinate(item.coordinates), sales: isSalesAssumptions(item.sales) ? item.sales : undefined, costs: isCostAssumptions(item.costs) ? item.costs : undefined, funding: isFundingAssumptions(item.funding) ? item.funding.usesLoan ? item.funding : { ownCapital: item.funding.ownCapital, usesLoan: false } : undefined }));
  } catch { return []; }
}

export function writePlans(key: string, plans: Plan[]): boolean {
  try { localStorage.setItem(key, JSON.stringify(plans)); return true; }
  catch { return false; }
}
