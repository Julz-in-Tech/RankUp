import type { Area, Category, PaginatedPlaceList, Place, WalkingRoute } from "../api/types";

// Test-only API responses (never used by the running app).

export const categories: Category[] = [
  { code: "taxi_rank", name: "Taxi rank", icon_key: "taxi_rank" },
  { code: "bus_stop", name: "Bus stop", icon_key: "bus_stop" },
];

export const soweto: Area = {
  id: "area-soweto",
  name: "Soweto",
  kind: "township",
  centroid: { lat: -26.2485, lng: 27.854 },
};

export function place(overrides: Partial<Place> = {}): Place {
  return {
    id: "p1",
    name: "Test Taxi Rank A (TEST DATA)",
    category: categories[0]!,
    area: { id: "area-soweto", name: "Soweto" },
    address_text: "",
    location: { lat: -26.25, lng: 27.85 },
    distance_m: 640,
    status: "active",
    verification: {
      status: "verified",
      status_label: "Verified by RankUp",
      source: { name: "RankUp development test data", kind: "dev_fixture" },
      last_verified_at: "2026-11-01T00:00:00Z",
      is_stale: false,
      is_dev_fixture: true,
    },
    ...overrides,
  };
}

export function page(results: Place[], count = results.length): PaginatedPlaceList {
  return { count, page: 1, page_size: 50, results };
}

// Johannesburg CBD → a turn → Noord Taxi Rank (a test route, not real directions).
const A = { lat: -26.2041, lng: 28.0473 };
const B = { lat: -26.201, lng: 28.0476 };
const C = { lat: -26.19902, lng: 28.04779 };

export const walk = {
  A,
  B,
  C,
  route: {
    distance_m: 575,
    duration_s: 441,
    path: [A, B, C],
    steps: [
      { instruction: "Head north onto Rissik Street", distance_m: 345, location: A },
      { instruction: "Turn right onto Plein Street", distance_m: 230, location: B },
      { instruction: "You have arrived", distance_m: 0, location: C },
    ],
    attribution: "Route: OSRM, © OpenStreetMap contributors",
  } satisfies WalkingRoute,
};
