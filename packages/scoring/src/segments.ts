import { SEGMENT_CAP, SEGMENT_POINTS, SEGMENT_ROLE_THRESHOLDS, SEGMENTS } from './constants.js';
import { distanceWeight, zoneWeight } from './distance.js';
import { atLeast } from './math.js';
import type { EvaluatedFacility, Segment, SegmentRole, SegmentScores } from './types.js';

/**
 * The entry's distance weight, recomputed only when the delivery simulation
 * reweights Zone C. Counted entries have no exact distance, so they keep their
 * zone's weight.
 */
function entryWeight(entry: EvaluatedFacility, zoneCWeight: number | undefined): number {
  if (zoneCWeight === undefined) return entry.distanceWeight;
  return entry.countedFrom !== undefined
    ? zoneWeight(entry.zone, zoneCWeight)
    : distanceWeight(entry.distanceMeters, zoneCWeight);
}

/**
 * Segment Score = min(100, Σ Facility Points × Distance Weight × Access Factor
 *                         × Data Quality × Facility Scale)
 *
 * Facilities are indicators of segment strength, never head counts.
 */
export function segmentScores(evaluated: readonly EvaluatedFacility[], zoneCWeight?: number): SegmentScores {
  const totals: SegmentScores = { student: 0, office: 0, resident: 0, commuter: 0, health: 0, general: 0 };

  for (const entry of evaluated) {
    const points = SEGMENT_POINTS[entry.facility.kind];
    if (points === undefined) continue;
    const factor =
      entryWeight(entry, zoneCWeight) * entry.accessFactor * entry.dataQuality * entry.scaleFactor * entry.weight;
    for (const segment of SEGMENTS) {
      const awarded = points[segment];
      if (awarded !== undefined) totals[segment] += awarded * factor;
    }
  }

  for (const segment of SEGMENTS) totals[segment] = Math.min(SEGMENT_CAP, totals[segment]);
  return totals;
}

export function segmentRole(score: number): SegmentRole {
  if (atLeast(score, SEGMENT_ROLE_THRESHOLDS.primary)) return 'primary';
  if (atLeast(score, SEGMENT_ROLE_THRESHOLDS.secondary)) return 'secondary';
  if (atLeast(score, SEGMENT_ROLE_THRESHOLDS.supporting)) return 'supporting';
  return 'insignificant';
}

export function segmentRoles(scores: SegmentScores): Record<Segment, SegmentRole> {
  return {
    student: segmentRole(scores.student),
    office: segmentRole(scores.office),
    resident: segmentRole(scores.resident),
    commuter: segmentRole(scores.commuter),
    health: segmentRole(scores.health),
    general: segmentRole(scores.general),
  };
}
