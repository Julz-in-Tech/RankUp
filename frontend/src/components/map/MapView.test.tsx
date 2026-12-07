/**
 * Performance checks for map markers (performance fix 2).
 *
 * Leaflet needs a real browser, so react-leaflet is replaced by a light stand-in that
 * records what the real library would do on each change:
 * - a marker commit with a NEW `eventHandlers` object = react-leaflet calls off() + on();
 * - a marker commit with a NEW `position` array = react-leaflet calls setLatLng().
 * The home page itself is the real one, with the real MapView inside it.
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { forwardRef, useEffect, useImperativeHandle, useRef, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Alert, Place } from "../../api/types";
import { categories, page, place } from "../../test/fixtures";
import { mockGeolocation, renderApp } from "../../test/utils";
import MapView from "./MapView";

const stats = vi.hoisted(() => ({ commits: 0, rebinds: 0, moves: 0 }));

vi.mock("react-leaflet", () => {
  const fakeMap = {
    invalidateSize: () => undefined,
    setView: () => undefined,
    fitBounds: () => undefined,
    flyTo: () => undefined,
    panTo: () => undefined,
    getZoom: () => 13,
  };
  interface MarkerProps {
    alt?: string;
    position: unknown;
    zIndexOffset?: number;
    eventHandlers?: { click?: () => void };
  }
  function Marker(props: MarkerProps) {
    const previous = useRef<MarkerProps | null>(null);
    useEffect(() => {
      if (props.alt === "You are here") return; // only rank and alert markers are measured
      stats.commits += 1;
      const before = previous.current;
      if (before && before.eventHandlers !== props.eventHandlers) stats.rebinds += 1;
      if (before && before.position !== props.position) stats.moves += 1;
      previous.current = props;
    });
    return (
      <button type="button" aria-label={props.alt} data-z={props.zIndexOffset} onClick={() => props.eventHandlers?.click?.()} />
    );
  }
  const MapContainer = forwardRef<unknown, { children?: ReactNode }>(function MapContainer({ children }, ref) {
    useImperativeHandle(ref, () => fakeMap);
    return <div data-testid="leaflet">{children}</div>;
  });
  const Nothing = () => null;
  return {
    MapContainer,
    Marker,
    TileLayer: Nothing,
    Polyline: Nothing,
    Circle: Nothing,
    CircleMarker: Nothing,
    Tooltip: Nothing,
    useMap: () => fakeMap,
    useMapEvents: () => fakeMap,
  };
});

// The shared test setup swaps the map for a placeholder; here we want the real MapView.
vi.mock("./LazyMapView", async () => ({ LazyMapView: (await import("./MapView")).default }));

const RANKS = 50;
const ranks: Place[] = Array.from({ length: RANKS }, (_, i) =>
  place({ id: `rank-${i}`, name: `Rank ${i}`, location: { lat: -26.1 + i / 1000, lng: 28.05 } }),
);
const alerts: Alert[] = Array.from({ length: 5 }, (_, i) => ({
  id: `alert-${i}`,
  alert_type: "police",
  alert_type_label: `Police ${i}`,
  location: { lat: -26.1, lng: 28.05 + i / 1000 },
  reported_at: new Date().toISOString(),
  last_confirmed_at: new Date().toISOString(),
  expires_at: new Date(Date.now() + 3600_000).toISOString(),
  still_there_count: 1,
  gone_count: 0,
  status_label: "Reported by the community – not confirmed",
  distance_m: 100,
}));

function mockHomeApi(results: () => Place[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
      if (url.pathname.endsWith("/places/nearby")) return json(page(results()));
      if (url.pathname.endsWith("/alerts")) return json(alerts);
      if (url.pathname.endsWith("/categories")) return json(categories);
      return new Response(JSON.stringify({ status: 404 }), { status: 404 });
    }),
  );
}

const mapStatus = () => screen.getByRole("status", { name: "Map status" });
const reset = () => Object.assign(stats, { commits: 0, rebinds: 0, moves: 0 });
const snapshot = () => ({ ...stats });

describe("home map markers (performance fix 2)", () => {
  beforeEach(reset);

  async function openHome() {
    mockHomeApi(() => ranks);
    mockGeolocation({ lat: -26.1, lng: 28.05 });
    renderApp("/");
    await waitFor(() => expect(mapStatus()).toHaveTextContent(`${RANKS} taxi ranks within 10 km of you`));
    await waitFor(() => expect(mapStatus()).toHaveTextContent("5 live alerts"));
    expect(screen.getAllByRole("button", { name: /^Taxi rank: Rank / })).toHaveLength(RANKS);
    reset();
  }

  it("a home re-render that changes nothing on the map touches no marker", async () => {
    await openHome();
    // "Find me" again, a few metres away: the page re-renders (locating → found), the ranks stay.
    await userEvent.click(screen.getByRole("button", { name: "Find me" }));
    await act(async () => undefined);
    const result = snapshot();
    console.info("[markers] unrelated home re-render:", result);
    expect(result).toEqual({ commits: 0, rebinds: 0, moves: 0 });
  });

  it("selecting a rank re-renders only the ranks whose look changes, and the click still works", async () => {
    await openHome();
    await userEvent.click(screen.getByRole("button", { name: "Taxi rank: Rank 3" }));
    expect(await screen.findByRole("region", { name: "Selected: Rank 3" })).toBeInTheDocument();
    const first = snapshot();
    console.info("[markers] select first rank:", first);
    expect(first).toEqual({ commits: 1, rebinds: 0, moves: 0 });
    expect(screen.getByRole("button", { name: "Taxi rank: Rank 3" })).toHaveAttribute("data-z", "1000");

    reset();
    await userEvent.click(screen.getByRole("button", { name: "Taxi rank: Rank 7" }));
    expect(await screen.findByRole("region", { name: "Selected: Rank 7" })).toBeInTheDocument();
    const second = snapshot();
    console.info("[markers] switch to another rank:", second);
    // Rank 3 loses its highlight, Rank 7 gains it: two markers, nothing rebound or moved.
    expect(second).toEqual({ commits: 2, rebinds: 0, moves: 0 });
    expect(screen.getByRole("button", { name: "Taxi rank: Rank 3" })).toHaveAttribute("data-z", "0");
  });

  it("alert pins keep their selection behaviour and don't disturb the rank markers", async () => {
    await openHome();
    await userEvent.click(screen.getByRole("button", { name: "Taxi rank: Rank 1" }));
    reset();
    await userEvent.click(screen.getByRole("button", { name: "Live alert: Police 2" }));
    expect(await screen.findByRole("region", { name: "Live alert: Police 2" })).toBeInTheDocument();
    // Selecting an alert closes the rank card (existing behaviour).
    expect(screen.queryByRole("region", { name: "Selected: Rank 1" })).not.toBeInTheDocument();
    const result = snapshot();
    console.info("[markers] select an alert:", result);
    // Rank 1 loses its highlight and alert 2 gains it.
    expect(result).toEqual({ commits: 2, rebinds: 0, moves: 0 });
    expect(screen.getByRole("button", { name: "Live alert: Police 2" })).toHaveAttribute("data-z", "1500");
  });

});

describe("MapView markers", () => {
  beforeEach(reset);

  it("still update when the ranks really change: only the changed marker moves", () => {
    const onSelect = vi.fn();
    const view = render(<MapView origin={null} places={ranks} selectedId={null} onSelect={onSelect} />);
    reset();

    // New data: rank 0 has moved, rank 49 is gone, the other 48 are unchanged objects
    // (TanStack Query keeps unchanged objects, so they compare equal by reference).
    const next = ranks
      .filter((r) => r.id !== "rank-49")
      .map((r) => (r.id === "rank-0" ? { ...r, location: { lat: -26.2, lng: 28.1 } } : r));
    view.rerender(<MapView origin={null} places={next} selectedId={null} onSelect={onSelect} />);

    expect(screen.getAllByRole("button", { name: /^Taxi rank: Rank / })).toHaveLength(RANKS - 1);
    const result = snapshot();
    console.info("[markers] one rank moved, one removed:", result);
    expect(result).toEqual({ commits: 1, rebinds: 0, moves: 1 });

    // A click on a marker still reaches the page.
    fireEvent.click(screen.getByRole("button", { name: "Taxi rank: Rank 5" }));
    expect(onSelect).toHaveBeenCalledWith("rank-5");
  });

  it("a new onSelect function rebinds handlers but never moves markers", () => {
    const view = render(<MapView origin={null} places={ranks} selectedId={null} onSelect={() => undefined} />);
    reset();
    view.rerender(<MapView origin={null} places={ranks} selectedId={null} onSelect={() => undefined} />);
    const result = snapshot();
    console.info("[markers] page passes a new onSelect:", result);
    expect(result).toEqual({ commits: RANKS, rebinds: RANKS, moves: 0 });
  });
});
