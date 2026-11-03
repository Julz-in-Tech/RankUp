import { describe, expect, it } from "vitest";

import { walk } from "../test/fixtures";
import { distanceBetween } from "./format";
import {
  distanceToNextTurn,
  distanceToPath,
  formatDuration,
  hasArrived,
  nextStepIndex,
  remainingDistance,
} from "./navigation";

const { A, B, C, route: ROUTE } = walk;

describe("distanceToPath", () => {
  it("is about zero on the route and grows when you walk away from it", () => {
    expect(distanceToPath(A, ROUTE.path)).toBeLessThan(1);
    const midway = { lat: (A.lat + B.lat) / 2, lng: (A.lng + B.lng) / 2 };
    expect(distanceToPath(midway, ROUTE.path)).toBeLessThan(1);
    // ~0.001° of longitude east of the first leg ≈ 100 m at Johannesburg's latitude.
    expect(distanceToPath({ lat: midway.lat, lng: midway.lng + 0.001 }, ROUTE.path)).toBeGreaterThan(90);
  });
});

describe("nextStepIndex", () => {
  it("moves on once you reach the next turn, and never goes backwards", () => {
    expect(nextStepIndex(ROUTE, A, 0)).toBe(0);
    expect(nextStepIndex(ROUTE, { lat: B.lat - 0.0001, lng: B.lng }, 0)).toBe(1); // ~11 m from the turn
    expect(nextStepIndex(ROUTE, A, 1)).toBe(1);
    expect(nextStepIndex(ROUTE, C, 0)).toBe(2); // skips straight to the end if you're already there
  });
});

describe("distances left and arrival", () => {
  it("counts the distance to the next turn plus the rest of the route", () => {
    expect(distanceToNextTurn(ROUTE, A, 0)).toBeCloseTo(distanceBetween(A, B), 0);
    expect(remainingDistance(ROUTE, A, 0)).toBeCloseTo(distanceBetween(A, B) + 230, 0);
  });

  it("says you've arrived within 25 m of the destination", () => {
    expect(hasArrived(ROUTE, C)).toBe(true);
    expect(hasArrived(ROUTE, B)).toBe(false);
  });
});

describe("formatDuration", () => {
  it("rounds walking times to whole minutes", () => {
    expect(formatDuration(441)).toBe("7 min");
    expect(formatDuration(20)).toBe("1 min");
    expect(formatDuration(3900)).toBe("1 h 5 min");
  });
});
