/**
 * Interactive map (Leaflet). Street, satellite, hybrid and terrain views,
 * full screen, "find me", and a walking route with live position
 * (docs/features/15-maps-and-walking-directions.md).
 *
 * Lazy-loaded (see LazyMapView) so the ~150 KB of map code is only downloaded
 * when a map is actually shown. The list view never depends on it.
 */
import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { Crosshair, Layers, LocateFixed, Maximize2, Minimize2, Navigation } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";

import type { LatLng, Place, WalkingRoute } from "../../api/types";
import { useGeolocation } from "../../hooks/useGeolocation";
import { AddressLine } from "../location/AddressLine";
import { categoryStyle } from "./categoryStyle";
import { MAP_LAYERS, saveMapLayer, savedMapLayer, type MapLayerId } from "./mapLayers";

// Johannesburg CBD: only used to centre an empty map before a location is chosen.
const DEFAULT_CENTRE: [number, number] = [-26.2041, 28.0473];

export interface MapViewProps {
  origin: LatLng | null;
  places: Place[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** A walking route to draw (place details). */
  route?: WalkingRoute | null;
  /** Live position while walking guidance is on: shown as a dot the map follows. */
  livePosition?: LatLng | null;
}

/** Places that haven't been mapped yet have no location, so they get no marker. */
function isMapped(place: Place): place is Place & { location: LatLng } {
  return place.location !== null;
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
        // On the dark map the selected marker gets an amber ring and glow.
        border: `3px solid ${selected ? "#FBBF24" : "#FFFFFF"}`,
        boxShadow: selected ? "0 0 0 4px rgba(251,191,36,.25), 0 4px 14px rgba(0,0,0,.6)" : "0 2px 8px rgba(0,0,0,.55)",
      }}
    >
      <Icon width={selected ? 22 : 18} height={selected ? 22 : 18} />
    </span>,
  );
  const icon = L.divIcon({ html, className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
  iconCache.set(cacheKey, icon);
  return icon;
}

/**
 * Fits the map to its content when the content CHANGES (different places, start
 * point or route), not on every re-render, so the user can pan and zoom freely.
 */
function FitToContent({ origin, places, route }: Pick<MapViewProps, "origin" | "places" | "route">) {
  const map = useMap();
  const points = useMemo(() => {
    if (route && route.path.length > 1) return route.path.map((p): [number, number] => [p.lat, p.lng]);
    const list: [number, number][] = places.filter(isMapped).map((p) => [p.location.lat, p.location.lng]);
    if (origin) list.push([origin.lat, origin.lng]);
    return list;
  }, [origin, places, route]);
  const signature = points.map((p) => p.join(",")).join(";");
  useEffect(() => {
    map.invalidateSize(); // the box may have just changed size (e.g. grown to show a route)
    if (points.length === 1) map.setView(points[0]!, 15);
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 17 });
    // Deliberately keyed on `signature` (the content), not the array object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature]);
  return null;
}

/** While walking, keeps the walker in view, until they drag the map themselves. */
function FollowPosition({
  position,
  following,
  onStopFollowing,
}: {
  position: LatLng;
  following: boolean;
  onStopFollowing: () => void;
}) {
  const map = useMap();
  useMapEvents({ dragstart: onStopFollowing });
  useEffect(() => {
    if (following) map.panTo([position.lat, position.lng]);
  }, [map, position, following]);
  return null;
}

const controlButton =
  "flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-ink-900/85 text-fg shadow-glass backdrop-blur-xl transition hover:bg-ink-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 disabled:opacity-60";

export default function MapView({ origin, places, selectedId, onSelect, route = null, livePosition = null }: MapViewProps) {
  const [map, setMap] = useState<L.Map | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [layerId, setLayerId] = useState<MapLayerId>(savedMapLayer);
  const [layersOpen, setLayersOpen] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [following, setFollowing] = useState(true);
  const { state: findMe, request: requestFindMe } = useGeolocation();
  const me = findMe.status === "success" ? findMe.coords : null;
  const layer = MAP_LAYERS.find((l) => l.id === layerId) ?? MAP_LAYERS[0]!;

  // Leaflet must re-measure after the map changes size; Esc leaves full screen.
  useEffect(() => {
    const timer = setTimeout(() => map?.invalidateSize(), 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullScreen(false);
    };
    if (fullScreen) document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
    };
  }, [fullScreen, map]);

  // Whenever the map's box changes size (page layout, rotating the phone), Leaflet re-measures.
  useEffect(() => {
    if (!map || !boxRef.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, [map]);

  // "Find me" moves the map to you once your location arrives.
  useEffect(() => {
    if (map && me) map.flyTo([me.lat, me.lng], Math.max(map.getZoom(), 16));
  }, [map, me]);

  // Each new walking session starts by following the walker (reset when a walk ends;
  // React's "adjust state while rendering" pattern, no extra effect pass).
  const walking = livePosition !== null;
  const [wasWalking, setWasWalking] = useState(walking);
  if (walking !== wasWalking) {
    setWasWalking(walking);
    if (!walking) setFollowing(true);
  }

  const markers = useMemo(
    () =>
      places.filter(isMapped).map((place) => (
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

  const routeLine = useMemo(() => route?.path.map((p): [number, number] => [p.lat, p.lng]) ?? [], [route]);
  const youAreHere = livePosition ?? me;
  const locationProblem = findMe.status === "denied" || findMe.status === "unavailable" || findMe.status === "unsupported";

  return (
    <div
      ref={boxRef}
      className={fullScreen ? "fixed inset-0 z-[1300] bg-ink-950" : "relative h-full w-full"}
      role={fullScreen ? "dialog" : undefined}
      aria-label={fullScreen ? "Full-screen map" : undefined}
    >
      <MapContainer
        ref={setMap}
        center={origin ? [origin.lat, origin.lng] : DEFAULT_CENTRE}
        zoom={13}
        maxZoom={layer.tiles[0]!.maxZoom}
        className="h-full w-full"
        scrollWheelZoom
      >
        {layer.tiles.map((tiles) => (
          <TileLayer
            key={`${layer.id}:${tiles.url}`}
            url={tiles.url}
            attribution={tiles.attribution}
            maxZoom={tiles.maxZoom}
            subdomains={tiles.subdomains ?? "abc"}
            className={tiles.className}
          />
        ))}
        {routeLine.length > 1 && (
          <>
            {/* A white edge under the blue line keeps the route visible on every map view. */}
            <Polyline positions={routeLine} pathOptions={{ color: "#FFFFFF", weight: 9, opacity: 0.85 }} />
            <Polyline positions={routeLine} pathOptions={{ color: "#4466E0", weight: 5, opacity: 1 }} />
            {/* Where the walk starts (hidden while walking: the live dot shows where you are). */}
            {!livePosition && (
              <CircleMarker center={routeLine[0]!} radius={7} pathOptions={{ color: "#4466E0", weight: 3, fillColor: "#FFFFFF", fillOpacity: 1 }} />
            )}
          </>
        )}
        {origin && !livePosition && (
          <CircleMarker
            center={[origin.lat, origin.lng]}
            radius={9}
            pathOptions={{ color: "#FFFFFF", weight: 3, fillColor: "#4466E0", fillOpacity: 1 }}
          />
        )}
        {markers}
        {youAreHere && (
          <>
            <CircleMarker
              center={[youAreHere.lat, youAreHere.lng]}
              radius={18}
              pathOptions={{ stroke: false, fillColor: "#38BDF8", fillOpacity: 0.2 }}
            />
            <CircleMarker
              center={[youAreHere.lat, youAreHere.lng]}
              radius={8}
              pathOptions={{ color: "#FFFFFF", weight: 3, fillColor: "#0EA5E9", fillOpacity: 1 }}
            />
          </>
        )}
        <FitToContent origin={origin} places={places} route={route} />
        {livePosition && (
          <FollowPosition position={livePosition} following={following} onStopFollowing={() => setFollowing(false)} />
        )}
      </MapContainer>

      {/* Controls sit outside the Leaflet container, so pressing them never pans the map. */}
      <div className="absolute right-3 top-3 z-[1000] flex flex-col items-end gap-2">
        <div className="relative">
          <button
            type="button"
            className={controlButton}
            aria-label="Map view"
            aria-expanded={layersOpen}
            title="Map view"
            onClick={() => setLayersOpen((open) => !open)}
          >
            <Layers className="h-5 w-5" aria-hidden="true" />
          </button>
          {layersOpen && (
            <fieldset className="glass-solid absolute right-12 top-0 w-40 rounded-2xl p-1.5">
              <legend className="sr-only">Map view</legend>
              {MAP_LAYERS.map((option) => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${option.id === layerId ? "bg-brand-400/15 text-brand-300" : "text-fg hover:bg-white/10"}`}
                >
                  <input
                    type="radio"
                    name="map-view"
                    className="sr-only"
                    checked={option.id === layerId}
                    onChange={() => {
                      setLayerId(option.id);
                      saveMapLayer(option.id);
                      setLayersOpen(false);
                    }}
                  />
                  {option.label}
                </label>
              ))}
            </fieldset>
          )}
        </div>
        <button
          type="button"
          className={controlButton}
          aria-label={fullScreen ? "Exit full screen" : "Full screen"}
          title={fullScreen ? "Exit full screen (Esc)" : "Full screen"}
          onClick={() => setFullScreen((on) => !on)}
        >
          {fullScreen ? <Minimize2 className="h-5 w-5" aria-hidden="true" /> : <Maximize2 className="h-5 w-5" aria-hidden="true" />}
        </button>
        <button
          type="button"
          className={controlButton}
          aria-label="Find me"
          title="Find me"
          disabled={findMe.status === "locating"}
          onClick={requestFindMe}
        >
          {findMe.status === "locating" ? (
            <Crosshair className="h-5 w-5 animate-pulse" aria-hidden="true" />
          ) : (
            <LocateFixed className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {livePosition && !following && (
        <button
          type="button"
          onClick={() => setFollowing(true)}
          className="btn-primary absolute bottom-8 left-1/2 z-[1000] -translate-x-1/2"
        >
          <Navigation className="h-4 w-4" aria-hidden="true" /> Re-centre
        </button>
      )}
      {me && !livePosition && (
        <div className="glass-solid absolute bottom-3 left-3 right-16 z-[1000] rounded-xl px-3 py-2">
          <AddressLine point={me} prefix="You're near" />
        </div>
      )}
      {locationProblem && (
        <p role="status" className="glass-solid absolute bottom-3 left-3 right-16 z-[1000] rounded-xl px-3 py-2 text-sm text-fg">
          We couldn't get your location. Check that location is allowed for this site.
        </p>
      )}
    </div>
  );
}
