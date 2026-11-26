import { clamp } from '../math.js';
import type { BusinessType } from '../types.js';
import { CATEGORY_TEMPLATES, DEMAND_MODEL } from './constants.js';
import type { CustomerEstimate, LocationSignal } from './types.js';

/**
 * Turns the location engine's signals into a customers-per-day range.
 *
 * mid   = category capacity × Demand Fit/100 × competitor share
 * share = 1 / (1 + k × saturation ratio), floored
 * band  = mid ± half-width, wider when data confidence is lower
 *
 * A simulation assumption, not a measurement: it is shown to the user as such
 * and any part of it can be overridden by hand.
 */
export function estimateCustomers(businessType: BusinessType, signal: LocationSignal): CustomerEstimate {
  const template = CATEGORY_TEMPLATES[businessType];
  const demand = clamp(signal.demandFit, 0, 100) / 100;
  const ratio = Math.max(0, signal.saturationRatio);
  const share = clamp(1 / (1 + DEMAND_MODEL.competitionK * ratio), DEMAND_MODEL.minShare, 1);
  const mid = template.capacityPerDay * demand * share;
  const halfWidth = clamp(
    DEMAND_MODEL.bandBase + DEMAND_MODEL.bandPerMissingConfidencePoint * (100 - clamp(signal.confidence, 0, 100)),
    0,
    DEMAND_MODEL.bandMax,
  );
  const rampMonths = Math.round(template.baseRampMonths + DEMAND_MODEL.rampMonthsPerSaturation * Math.min(ratio, 2));
  return {
    low: Math.floor(mid * (1 - halfWidth)),
    mid: Math.round(mid),
    high: Math.ceil(mid * (1 + halfWidth)),
    share,
    rampMonths,
    halfWidth,
  };
}
