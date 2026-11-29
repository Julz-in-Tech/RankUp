import { useCallback, useState } from "react";

import type { LatLng } from "../api/types";

export type GeolocationState =
  | { status: "idle" }
  | { status: "locating" }
  | { status: "success"; coords: LatLng; accuracyM: number }
  | { status: "denied" | "unavailable" | "unsupported" };

/**
 * Asks for the device's location ONLY when `request()` is called: after the user
 * taps a button, or as the home map opens (decision D22). Never in the background.
 * A timeout counts as "unavailable".
 */
export function useGeolocation({ highAccuracy = false }: { highAccuracy?: boolean } = {}) {
  const [state, setState] = useState<GeolocationState>({ status: "idle" });

  const request = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setState({ status: "unsupported" });
      return;
    }
    setState({ status: "locating" });
    navigator.geolocation.getCurrentPosition(
      (position) =>
        setState({
          status: "success",
          coords: { lat: position.coords.latitude, lng: position.coords.longitude },
          accuracyM: position.coords.accuracy,
        }),
      (error) =>
        setState({ status: error.code === error.PERMISSION_DENIED ? "denied" : "unavailable" }),
      // High accuracy (GPS) takes longer and uses more battery, so pages opt in; it also
      // refuses a cached position, so the pin is where you are NOW.
      highAccuracy
        ? { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 }
        : { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 },
    );
  }, [highAccuracy]);

  return { state, request };
}

export const GEOLOCATION_MESSAGES: Record<"denied" | "unavailable" | "unsupported", string> = {
  denied: "No problem — location is off. Search for a place instead.",
  unavailable: "We couldn't find your location right now. Search for a place instead.",
  unsupported: "This device can't share its location. Search for a place instead.",
};
