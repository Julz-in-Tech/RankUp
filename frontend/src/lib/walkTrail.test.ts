import { describe, expect, it } from "vitest";

import { addFix, formatElapsed, MAX_ACCURACY_M, movement, trailDistance, type TrailPoint } from "./walkTrail";

// ~0.0009° latitude ≈ 100 m in Johannesburg.
const at = (north100m: number, t: number, accuracyM = 10): TrailPoint => ({
  lat: -26.2 + north100m * 0.0009,
  lng: 28.04,
  t,
  accuracyM,
});

describe("walk trail", () => {
  it("keeps accurate fixes that moved, and drops jitter and inaccurate jumps", () => {
    let trail: TrailPoint[] = [];
    trail = addFix(trail, at(0, 0));
    trail = addFix(trail, at(0.01, 1000)); // ~1 m: standing still
    trail = addFix(trail, at(5, 2000, MAX_ACCURACY_M + 1)); // a 500 m GPS jump
    trail = addFix(trail, at(1, 60_000));
    expect(trail).toHaveLength(2);
    expect(trailDistance(trail)).toBeGreaterThan(95);
    expect(trailDistance(trail)).toBeLessThan(105);
  });

  it("tells walking from riding by speed over the last minute", () => {
    // 100 m per minute ≈ 6 km/h: walking.
    const walk = [at(0, 0), at(0.5, 30_000), at(1, 60_000)];
    expect(movement(walk)).toBe("walking");
    // 500 m in 60 s = 30 km/h: a taxi.
    const ride = [at(0, 0), at(2.5, 30_000), at(5, 60_000)];
    expect(movement(ride)).toBe("vehicle");
    // Too little data yet.
    expect(movement([at(0, 0), at(0.1, 5_000)])).toBe("unknown");
  });

  it("formats time on the move", () => {
    expect(formatElapsed(12 * 60_000)).toBe("12 min");
    expect(formatElapsed(65 * 60_000)).toBe("1 h 05 min");
  });
});
