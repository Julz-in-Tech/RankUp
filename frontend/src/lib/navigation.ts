/**
 * Turn-by-turn walking guidance: the maths, kept separate from React so it can
 * be unit tested. See docs/features/15-maps-and-walking-directions.md.
 */
import type { LatLng, WalkingRoute } from "../api/types";
import { distanceBetween } from "./format";

/** Within this many metres of the next turn, we move on to the turn after it. */
export const STEP_REACHED_M = 20;
/** Within this many metres of the destination, you have arrived. */
export const ARRIVED_M = 25;
/** Further than this from the route line, you have left the route (GPS is rarely better than ~15 m). */
export const OFF_ROUTE_M = 45;

/**
 * Shortest distance in metres from a point to the route line. Over a few hundred
 * metres the Earth is flat enough to treat lat/lng as x/y once longitude is
 * scaled by cos(latitude).
 */
export function distanceToPath(point: LatLng, path: LatLng[]): number {
  if (path.length === 0) return Infinity;
  if (path.length === 1) return distanceBetween(point, path[0]!);
  const metresPerDegLat = 111_320;
  const metresPerDegLng = 111_320 * Math.cos((point.lat * Math.PI) / 180);
  const toXY = (p: LatLng) => ({ x: (p.lng - point.lng) * metresPerDegLng, y: (p.lat - point.lat) * metresPerDegLat });
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const a = toXY(path[i]!);
    const b = toXY(path[i + 1]!);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    // How far along the segment the closest point is (0 = at a, 1 = at b).
    const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / lengthSq));
    best = Math.min(best, Math.hypot(a.x + t * dx, a.y + t * dy));
  }
  return best;
}

/**
 * Which step to show: moves forward to the furthest turn the walker has reached.
 * Looks past the very next turn too, so a GPS gap can't leave guidance stuck on
 * a turn that was already passed. Never goes backwards.
 */
export function nextStepIndex(route: WalkingRoute, position: LatLng, current: number): number {
  let index = current;
  for (let later = current + 1; later < route.steps.length; later++) {
    if (distanceBetween(position, route.steps[later]!.location) <= STEP_REACHED_M) index = later;
  }
  return index;
}

/** Metres to the next turn (or to the destination after the last turn). */
export function distanceToNextTurn(route: WalkingRoute, position: LatLng, stepIndex: number): number {
  const target = route.steps[stepIndex + 1]?.location ?? route.path[route.path.length - 1] ?? position;
  return distanceBetween(position, target);
}

/** Metres left: to the next turn, plus every step after it. */
export function remainingDistance(route: WalkingRoute, position: LatLng, stepIndex: number): number {
  const later = route.steps.slice(stepIndex + 1).reduce((sum, step) => sum + step.distance_m, 0);
  return distanceToNextTurn(route, position, stepIndex) + later;
}

export function hasArrived(route: WalkingRoute, position: LatLng): boolean {
  const end = route.path[route.path.length - 1];
  return end !== undefined && distanceBetween(position, end) <= ARRIVED_M;
}

/** "8 min" / "1 h 5 min". Walking times are estimates, so whole minutes are enough. */
export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
