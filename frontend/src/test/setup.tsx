import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// The map is tested in the browser, not in jsdom (Leaflet needs real layout).
vi.mock("../components/map/LazyMapView", () => ({
  LazyMapView: () => <div data-testid="map" />,
}));

// jsdom doesn't implement scrolling.
window.scrollTo = () => undefined;

afterEach(() => {
  cleanup();
  localStorage.clear();
});
