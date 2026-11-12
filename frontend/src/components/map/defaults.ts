import type { LatLng } from "../../api/types";

/**
 * Johannesburg CBD: where a map opens before the user has chosen a location.
 * Kept outside MapView so pages can use it without loading the map code.
 */
export const DEFAULT_CENTRE: LatLng = { lat: -26.2041, lng: 28.0473 };
export const DEFAULT_CENTRE_LABEL = "Johannesburg CBD";
