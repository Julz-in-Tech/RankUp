import type { Area, Category, PaginatedPlaceList, Place } from "../api/types";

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
