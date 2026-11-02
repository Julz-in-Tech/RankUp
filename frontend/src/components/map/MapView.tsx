/**
 * Interactive map (Leaflet + OpenStreetMap tiles).
 *
 * Lazy-loaded (see LazyMapView) so the ~150 KB of map code is only downloaded
 * when a map is actually shown. The list view never depends on it.
 */
import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect, useMemo } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CircleMarker, MapContainer, Marker, TileLayer, useMap } from "react-leaflet";

import type { LatLng, Place } from "../../api/types";
import { categoryStyle } from "./categoryStyle";

// Johannesburg CBD: only used to centre an empty map before a location is chosen.
const DEFAULT_CENTRE: [number, number] = [-26.2041, 28.0473];

export interface MapViewProps {
  origin: LatLng | null;
  places: Place[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const iconCache = new Map<string, L.DivIcon>();

/** Marker icons are built from OUR static SVG only, never from API text (no XSS). */
function markerIcon(iconKey: string, selected: boolean): L.DivIcon {
  const cacheKey = `${iconKey}:${selected}`;
  const cached = iconCache.get(cacheKey);
  if (cached) return cached;

  const { Icon, bg, fg } = categoryStyle(iconKey);
  const size = selected ? 44 : 36;
  const html = renderToStaticMarkup(
    <span
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: 12,
        background: bg,
        color: fg,
        border: `3px solid ${selected ? "#0F172A" : "#FFFFFF"}`,
        boxShadow: "0 2px 6px rgba(15,23,42,.35)",
      }}
    >
      <Icon width={selected ? 22 : 18} height={selected ? 22 : 18} />
    </span>,
  );
  const icon = L.divIcon({ html, className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
  iconCache.set(cacheKey, icon);
  return icon;
}

function FitToContent({ origin, places }: Pick<MapViewProps, "origin" | "places">) {
  const map = useMap();
  useEffect(() => {
    const points: [number, number][] = places.map((p) => [p.location.lat, p.location.lng]);
    if (origin) points.push([origin.lat, origin.lng]);
    if (points.length === 1) map.setView(points[0]!, 15);
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 16 });
  }, [map, origin, places]);
  return null;
}

export default function MapView({ origin, places, selectedId, onSelect }: MapViewProps) {
  const markers = useMemo(
    () =>
      places.map((place) => (
        <Marker
          key={place.id}
          position={[place.location.lat, place.location.lng]}
          icon={markerIcon(place.category.icon_key, place.id === selectedId)}
          title={place.name}
          alt={`${place.category.name}: ${place.name}`}
          keyboard
          zIndexOffset={place.id === selectedId ? 1000 : 0}
          eventHandlers={{ click: () => onSelect(place.id) }}
        />
      )),
    [places, selectedId, onSelect],
  );

  return (
    <MapContainer
      center={origin ? [origin.lat, origin.lng] : DEFAULT_CENTRE}
      zoom={13}
      className="h-full w-full"
      scrollWheelZoom
    >
      <TileLayer
        // Decision D5: OSM's public tiles are fine for development; production
        // will use a tile provider with proper capacity.
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      {origin && (
        <CircleMarker
          center={[origin.lat, origin.lng]}
          radius={9}
          pathOptions={{ color: "#FFFFFF", weight: 3, fillColor: "#2563EB", fillOpacity: 1 }}
        />
      )}
      {markers}
      <FitToContent origin={origin} places={places} />
    </MapContainer>
  );
}
