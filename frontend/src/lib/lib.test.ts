import { describe, expect, it, vi } from "vitest";

import { ApiError, apiGet, buildUrl } from "../api/client";
import { directionsUrl, distanceBetween, formatDistance } from "./format";
import { addRecentSearch, clearRecentSearches, getRecentSearches } from "./recentSearches";

describe("formatDistance", () => {
  it.each([
    [null, ""],
    [4, "10 m"],
    [640, "640 m"],
    [1500, "1.5 km"],
    [23_400, "23 km"],
  ])("%s → %s", (metres, expected) => {
    expect(formatDistance(metres)).toBe(expected);
  });
});

describe("distanceBetween", () => {
  it("is zero for the same point and about 1.1 km for 0.01° of latitude", () => {
    const cbd = { lat: -26.2041, lng: 28.0473 };
    expect(distanceBetween(cbd, cbd)).toBe(0);
    expect(distanceBetween(cbd, { lat: -26.1941, lng: 28.0473 })).toBeCloseTo(1112, -1);
  });
});

describe("directionsUrl", () => {
  it("builds a maps link to the destination", () => {
    expect(directionsUrl({ lat: -26.2, lng: 28.04 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=-26.2,28.04",
    );
  });
});

describe("recent searches (decision D10)", () => {
  it("keeps the 5 most recent, newest first, without duplicates", () => {
    for (const n of [1, 2, 3, 4, 5, 6, 3]) addRecentSearch({ id: `a${n}`, name: `Area ${n}` });
    expect(getRecentSearches().map((r) => r.id)).toEqual(["a3", "a6", "a5", "a4", "a2"]);
  });

  it("stores names and ids only — never coordinates", () => {
    addRecentSearch({ id: "a1", name: "Soweto", lat: -26.2, lng: 27.8 } as never);
    expect(localStorage.getItem("rankup.recentSearches")).toBe('[{"id":"a1","name":"Soweto"}]');
  });

  it("can be cleared", () => {
    addRecentSearch({ id: "a1", name: "Soweto" });
    clearRecentSearches();
    expect(getRecentSearches()).toEqual([]);
  });

  it("survives blocked or corrupted storage", () => {
    localStorage.setItem("rankup.recentSearches", "{not json");
    expect(getRecentSearches()).toEqual([]);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => addRecentSearch({ id: "a1", name: "Soweto" })).not.toThrow();
  });
});

describe("api client", () => {
  it("builds /api/v1 URLs and drops empty parameters", () => {
    expect(buildUrl("/places/nearby", { lat: -26.2, lng: 28, categories: undefined, q: "" })).toBe(
      "/api/v1/places/nearby?lat=-26.2&lng=28",
    );
  });

  it("turns problem+json errors into ApiError with a friendly message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ type: "validation_error", status: 400, errors: { radius_m: ["Too big"] } }), {
          status: 400,
        }),
      ),
    );
    const error = await apiGet<never>("/places/nearby").catch((e: ApiError) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.type).toBe("validation_error");
    expect(error.fieldErrors).toEqual({ radius_m: ["Too big"] });
    expect(error.message).not.toContain("radius_m"); // no technical details for passengers
  });

  it("reports being offline when the network fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    const error = await apiGet<never>("/categories").catch((e: ApiError) => e);
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/offline/i);
  });
});
