/**
 * Walk trail maths (docs/features/18-walk-trail.md): which GPS fixes to keep,
 * how far you've walked, and whether you seem to be walking or in a vehicle.
 * Pure functions, so they are easy to test.
 */
import type { LatLng } from "../api/types";
import { distanceBetween } from "./format";

export interface TrailPoint extends LatLng {
  /** Milliseconds since 1970 (from the GPS fix). */
  t: number;
  /** How sure the device is about this fix, in metres. */
  accuracyM: number;
}

/** Fixes less sure than this are dropped: indoors or under tall buildings GPS can jump 100+ m. */
export const MAX_ACCURACY_M = 50;
/** Smaller moves are GPS jitter while standing still, not steps. */
export const MIN_STEP_M = 5;

/** Add a fix to the trail if it is accurate enough and actually moved; returns the (possibly same) trail. */
export function addFix(trail: TrailPoint[], fix: TrailPoint): TrailPoint[] {
  if (fix.accuracyM > MAX_ACCURACY_M) return trail;
  const last = trail.at(-1);
  if (last && distanceBetween(last, fix) < MIN_STEP_M) return trail;
  return [...trail, fix];
}

/** Total length of the trail in metres. */
export function trailDistance(trail: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < trail.length; i++) total += distanceBetween(trail[i - 1]!, trail[i]!);
  return total;
}

export type Movement = "still" | "walking" | "vehicle" | "unknown";

/** Normal walking is about 3–6 km/h; anything above 15 km/h is a taxi, bus or car. */
export const VEHICLE_KMH = 15;

/**
 * How you seem to be moving, from the last minute of fixes. Speed is distance over
 * time across the whole window (not between two fixes), so one GPS jump can't
 * flip it to "vehicle".
 */
export function movement(trail: TrailPoint[], windowMs = 60_000): Movement {
  const last = trail.at(-1);
  if (!last) return "unknown";
  const recent = trail.filter((p) => last.t - p.t <= windowMs);
  const first = recent[0]!;
  const seconds = (last.t - first.t) / 1000;
  if (recent.length < 3 || seconds < 15) return "unknown";
  const kmh = (trailDistance(recent) / seconds) * 3.6;
  if (kmh < 1) return "still";
  return kmh >= VEHICLE_KMH ? "vehicle" : "walking";
}

/** "12 min", "1 h 05 min" */
export function formatElapsed(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}
