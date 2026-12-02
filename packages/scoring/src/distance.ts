import { ZONE_LIMITS_METERS, ZONE_TRANSITION_METERS, ZONE_WEIGHTS } from './constants.js';
import type { LatLng, Zone } from './types.js';

const EARTH_RADIUS_METERS = 6_371_008.8;
const ZONE_ORDER: readonly Zone[] = ['a', 'b', 'c'];

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Straight-line (great-circle) distance, the documented fallback for network routing. */
export function haversineMeters(from: LatLng, to: LatLng): number {
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Zone for a distance, or `null` beyond the 1,500 m analysis radius. */
export function zoneFor(distanceMeters: number): Zone | null {
  for (const zone of ZONE_ORDER) {
    if (distanceMeters <= ZONE_LIMITS_METERS[zone]) return zone;
  }
  return null;
}

/** Distance weight of a zone. `zoneCWeight` overrides Zone C for the delivery simulation. */
export function zoneWeight(zone: Zone, zoneCWeight?: number): number {
  return zone === 'c' && zoneCWeight !== undefined ? zoneCWeight : ZONE_WEIGHTS[zone];
}

/**
 * Distance weight at an exact distance. Inside a zone it is the zone's weight;
 * within `ZONE_TRANSITION_METERS` of the A/B or B/C edge it moves in a straight
 * line to the next zone's weight, so a facility 2 m either side of an edge
 * counts almost the same. 0 beyond the 1,500 m analysis radius.
 */
export function distanceWeight(distanceMeters: number, zoneCWeight?: number): number {
  const zone = zoneFor(distanceMeters);
  if (zone === null) return 0;
  const half = ZONE_TRANSITION_METERS;
  const edges: readonly [number, Zone, Zone][] = [
    [ZONE_LIMITS_METERS.a, 'a', 'b'],
    [ZONE_LIMITS_METERS.b, 'b', 'c'],
  ];
  for (const [edge, inner, outer] of edges) {
    if (Math.abs(distanceMeters - edge) < half) {
      const t = (distanceMeters - (edge - half)) / (2 * half);
      const from = zoneWeight(inner, zoneCWeight);
      return from + (zoneWeight(outer, zoneCWeight) - from) * t;
    }
  }
  return zoneWeight(zone, zoneCWeight);
}
