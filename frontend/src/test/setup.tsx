import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// The map is tested in the browser, not in jsdom (Leaflet needs real layout).
// The stub keeps the map's "Find me" button when the page owns the location (onFindMe).
vi.mock("../components/map/LazyMapView", () => ({
  LazyMapView: ({ onFindMe }: { onFindMe?: () => void }) => (
    <div data-testid="map">
      {onFindMe && (
        <button type="button" onClick={onFindMe}>
          Find me
        </button>
      )}
    </div>
  ),
}));

vi.mock("../features/alerts/LazyAlertsMap", () => ({
  LazyAlertsMap: ({ onPick }: { onPick: (p: { lat: number; lng: number }) => void }) => (
    <button type="button" data-testid="alerts-map" onClick={() => onPick({ lat: -26.2, lng: 28.04 })}>
      map
    </button>
  ),
}));

// jsdom doesn't implement scrolling.
window.scrollTo = () => undefined;

afterEach(() => {
  cleanup();
  localStorage.clear();
  // A fake geolocation set by one test must not leak into the next (the home map
  // now asks for the position as soon as it opens, so leakage would change results).
  delete (navigator as { geolocation?: unknown }).geolocation;
});
