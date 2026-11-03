/**
 * Walking route + turn-by-turn guidance to one place (docs/features/15-…).
 *
 * Privacy: location is read only after the user taps a button. Live tracking
 * (watchPosition) runs ONLY between "Start walking" and "Stop" / arrival /
 * leaving the page — never in the background. Positions go to our backend only
 * to calculate the route, and are never saved.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { fetchWalkingRoute } from "../../api/queries";
import type { LatLng, WalkingRoute } from "../../api/types";
import { useOrigin } from "../../app/OriginContext";
import { distanceToPath, hasArrived, nextStepIndex, OFF_ROUTE_M } from "../../lib/navigation";

/** Re-routing calls the backend, which is rate limited: at most once every 15 s. */
const REROUTE_GAP_MS = 15_000;

export type WalkingMode = "idle" | "loading" | "preview" | "navigating" | "arrived";

const NO_LOCATION = "We need your location to plan a walking route. Allow location for this site and try again.";

function currentPosition(): Promise<LatLng | null> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  });
}

export function useWalkingNavigation(destination: LatLng | null) {
  const { origin } = useOrigin();
  const [mode, setMode] = useState<WalkingMode>("idle");
  const [route, setRoute] = useState<WalkingRoute | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [position, setPosition] = useState<LatLng | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [rerouting, setRerouting] = useState(false);
  const [startLabel, setStartLabel] = useState<string>("your location");

  const routeRef = useRef<WalkingRoute | null>(null);
  const watchId = useRef<number | null>(null);
  const wakeLock = useRef<WakeLockSentinel | null>(null);
  const lastRouteAt = useRef(0);
  const busy = useRef(false);

  const loadRoute = useCallback(
    async (from: LatLng) => {
      if (!destination) return null;
      lastRouteAt.current = Date.now();
      try {
        const next = await fetchWalkingRoute(from, destination);
        routeRef.current = next;
        setRoute(next);
        setStepIndex(0);
        setError(null);
        return next;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Walking directions aren't available right now.");
        return null;
      }
    },
    [destination],
  );

  const stopWatching = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    wakeLock.current?.release().catch(() => undefined);
    wakeLock.current = null;
  }, []);

  // Leaving the page always stops tracking.
  useEffect(() => stopWatching, [stopWatching]);

  /** Plan the route and show it on the map (no tracking yet). */
  const showRoute = useCallback(async () => {
    setMode("loading");
    setError(null);
    // Start from the point already chosen on Home/Nearby, else ask for the location once.
    setStartLabel(origin?.kind === "area" ? origin.label : "your location");
    const from = origin?.coords ?? (await currentPosition());
    if (!from) {
      setError(NO_LOCATION);
      setMode("idle");
      return;
    }
    setMode((await loadRoute(from)) ? "preview" : "idle");
  }, [origin, loadRoute]);

  const onPosition = useCallback(
    async (fix: GeolocationPosition) => {
      const here = { lat: fix.coords.latitude, lng: fix.coords.longitude };
      setPosition(here);
      if (busy.current) return;
      let current = routeRef.current;

      // No route yet, or the walker has left it: plan a new one from here.
      const offRoute = !current || distanceToPath(here, current.path) > OFF_ROUTE_M;
      if (offRoute && Date.now() - lastRouteAt.current > REROUTE_GAP_MS) {
        busy.current = true;
        setRerouting(true);
        current = (await loadRoute(here)) ?? current;
        setRerouting(false);
        busy.current = false;
      }
      if (!current) return;

      if (hasArrived(current, here)) {
        stopWatching();
        setMode("arrived");
        return;
      }
      const route = current;
      setStepIndex((index) => nextStepIndex(route, here, index));
    },
    [loadRoute, stopWatching],
  );

  /** Turn-by-turn: follow the walker's position until they stop or arrive. */
  const start = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setError(NO_LOCATION);
      return;
    }
    setError(null);
    setMode("navigating");
    // The first fix re-plans from the walker's real position if they're not on the route.
    lastRouteAt.current = 0;
    // Keep the screen on while walking (supported browsers only; harmless elsewhere).
    navigator.wakeLock
      ?.request("screen")
      .then((lock) => (wakeLock.current = lock))
      .catch(() => undefined);
    watchId.current = navigator.geolocation.watchPosition(
      (fix) => void onPosition(fix),
      (e) => {
        stopWatching();
        setError(e.code === e.PERMISSION_DENIED ? NO_LOCATION : "We lost your location. Check your GPS and try again.");
        setMode(routeRef.current ? "preview" : "idle");
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 30_000 },
    );
  }, [onPosition, stopWatching]);

  const stop = useCallback(() => {
    stopWatching();
    setPosition(null);
    setMode(routeRef.current ? "preview" : "idle");
  }, [stopWatching]);

  const clear = useCallback(() => {
    stopWatching();
    routeRef.current = null;
    setRoute(null);
    setPosition(null);
    setError(null);
    setMode("idle");
  }, [stopWatching]);

  return { mode, route, error, position, stepIndex, rerouting, startLabel, showRoute, start, stop, clear };
}

export type WalkingNavigation = ReturnType<typeof useWalkingNavigation>;
