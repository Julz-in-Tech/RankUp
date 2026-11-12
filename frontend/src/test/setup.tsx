import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// The map is tested in the browser, not in jsdom (Leaflet needs real layout).
vi.mock("../components/map/LazyMapView", () => ({
  LazyMapView: () => <div data-testid="map" />,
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
});
