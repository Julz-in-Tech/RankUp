/**
 * Records a walk while the page is open (docs/features/18-walk-trail.md).
 *
 * Privacy: GPS is watched ONLY between "Start walk" and "Stop" (or leaving the page).
 * The trail lives in this component's memory: it is never saved, never sent to our
 * server, and gone when you stop. Only "Guide me back" sends two points (where you
 * are and where you started) to our backend to calculate a walking route, exactly
 * like walking directions to a rank.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { fetchWalkingRoute } from "../../api/queries";
import type { WalkingRoute } from "../../api/types";
import { addFix, type TrailPoint } from "../../lib/walkTrail";

export type WalkStatus = "idle" | "starting" | "recording" | "stopped" | "denied" | "unavailable";

export function useWalkTrail() {
  const [status, setStatus] = useState<WalkStatus>("idle");
  const [trail, setTrail] = useState<TrailPoint[]>([]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [stoppedAt, setStoppedAt] = useState<number | null>(null);
  const [routeBack, setRouteBack] = useState<WalkingRoute | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const watchId = useRef<number | null>(null);
  const wakeLock = useRef<WakeLockSentinel | null>(null);

  const stopWatching = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    wakeLock.current?.release().catch(() => undefined);
    wakeLock.current = null;
  }, []);

  // Leaving the page always stops tracking.
  useEffect(() => stopWatching, [stopWatching]);

  const start = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setStatus("unavailable");
      return;
    }
    setTrail([]);
    setRouteBack(null);
    setRouteError(null);
    setStoppedAt(null);
    setStartedAt(Date.now());
    setStatus("starting");
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        setStatus("recording");
        setTrail((current) =>
          addFix(current, {
            lat: p.coords.latitude,
            lng: p.coords.longitude,
            t: p.timestamp || Date.now(),
            accuracyM: p.coords.accuracy,
          }),
        );
      },
      (error) => {
        stopWatching();
        setStatus(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 },
    );
    // Keep the screen on while walking, if the phone allows it (optional).
    navigator.wakeLock
      ?.request("screen")
      .then((lock) => {
        wakeLock.current = lock;
      })
      .catch(() => undefined);
  }, [stopWatching]);

  const stop = useCallback(() => {
    stopWatching();
    setStoppedAt(Date.now());
    setStatus("stopped");
  }, [stopWatching]);

  /** Forget the walk entirely. */
  const reset = useCallback(() => {
    stopWatching();
    setTrail([]);
    setStartedAt(null);
    setStoppedAt(null);
    setRouteBack(null);
    setRouteError(null);
    setStatus("idle");
  }, [stopWatching]);

  const guideBack = useCallback(async () => {
    const here = trail.at(-1);
    const begin = trail[0];
    if (!here || !begin) return;
    setRouteLoading(true);
    try {
      setRouteBack(await fetchWalkingRoute(here, begin));
      setRouteError(null);
    } catch (e) {
      setRouteError(e instanceof Error ? e.message : "Walking directions aren't available right now.");
    } finally {
      setRouteLoading(false);
    }
  }, [trail]);

  return { status, trail, startedAt, stoppedAt, start, stop, reset, routeBack, routeError, routeLoading, guideBack };
}
