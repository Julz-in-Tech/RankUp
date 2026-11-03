/**
 * The map views the user can switch between (docs/features/15-…).
 * All are free tile services that need their credit shown on the map; heavy
 * production use needs a commercial provider (decision D5). If you add a
 * host here, add it to `img-src` in frontend/vercel.json too.
 */
export type MapLayerId = "street" | "satellite" | "hybrid" | "terrain";

export interface TileSource {
  url: string;
  attribution: string;
  maxZoom: number;
  subdomains?: string;
  /** CSS class on the tile layer, e.g. to darken light street tiles (src/index.css). */
  className?: string;
}

const OSM_CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const ESRI_CREDIT = 'Imagery &copy; <a href="https://www.esri.com">Esri</a>, Maxar, Earthstar Geographics';

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const imagery: TileSource = { url: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, attribution: ESRI_CREDIT, maxZoom: 19 };

export const MAP_LAYERS: { id: MapLayerId; label: string; tiles: TileSource[] }[] = [
  {
    id: "street",
    label: "Street",
    // Decision D5: OSM's public tiles are fine for development only.
    tiles: [{ url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: OSM_CREDIT, maxZoom: 19, className: "rankup-tiles-dark" }],
  },
  { id: "satellite", label: "Satellite", tiles: [imagery] },
  {
    id: "hybrid",
    label: "Hybrid",
    // Satellite photos with roads and place names drawn on top.
    tiles: [
      imagery,
      { url: `${ESRI}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`, attribution: "", maxZoom: 19 },
      { url: `${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`, attribution: "", maxZoom: 19 },
    ],
  },
  {
    id: "terrain",
    label: "Terrain",
    // Hills, contour lines and the coordinate grid.
    tiles: [
      {
        url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
        subdomains: "abc",
        attribution: `${OSM_CREDIT}, SRTM | Style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)`,
        maxZoom: 17,
        className: "rankup-tiles-dim",
      },
    ],
  },
];

const STORAGE_KEY = "rankup.mapLayer";

/** The view the user last picked on this device (a display preference only). */
export function savedMapLayer(): MapLayerId {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return MAP_LAYERS.some((layer) => layer.id === value) ? (value as MapLayerId) : "street";
  } catch {
    return "street";
  }
}

export function saveMapLayer(id: MapLayerId) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Not saved; the choice still applies until the page is reloaded.
  }
}
