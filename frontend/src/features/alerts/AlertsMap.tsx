/**
 * Map of live alerts. Tapping the map chooses where a new alert is reported.
 * Lazy-loaded (see LazyAlertsMap) so Leaflet only downloads when the map is shown.
 */
import "leaflet/dist/leaflet.css";

import { useEffect } from "react";
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";

import type { Alert, LatLng } from "../../api/types";
import { MAP_LAYERS } from "../../components/map/mapLayers";

export interface AlertsMapProps {
  centre: LatLng;
  alerts: Alert[];
  /** Where a new alert would be reported (shown as a ring, the ~200 m it is rounded to). */
  picked: LatLng | null;
  onPick: (point: LatLng) => void;
}

function ClickToPick({ onPick }: { onPick: (point: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function Recentre({ centre }: { centre: LatLng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([centre.lat, centre.lng], map.getZoom());
  }, [map, centre.lat, centre.lng]);
  return null;
}

export default function AlertsMap({ centre, alerts, picked, onPick }: AlertsMapProps) {
  const street = MAP_LAYERS[0]!.tiles[0]!;
  return (
    <MapContainer center={[centre.lat, centre.lng]} zoom={13} className="h-full w-full" scrollWheelZoom={false}>
      <TileLayer url={street.url} attribution={street.attribution} maxZoom={street.maxZoom} className={street.className} />
      <Recentre centre={centre} />
      <ClickToPick onPick={onPick} />
      <CircleMarker center={[centre.lat, centre.lng]} radius={7} pathOptions={{ color: "#FFFFFF", fillColor: "#14213D", fillOpacity: 1, weight: 2 }}>
        <Tooltip>Your starting point</Tooltip>
      </CircleMarker>
      {alerts.map((alert) => (
        // Alert text comes from our fixed list of types (no free text), rendered by React as text.
        <CircleMarker
          key={alert.id}
          center={[alert.location.lat, alert.location.lng]}
          radius={11}
          pathOptions={{ color: "#FFFFFF", fillColor: "#E0A43A", fillOpacity: 0.95, weight: 2 }}
        >
          <Tooltip>{alert.alert_type_label}</Tooltip>
        </CircleMarker>
      ))}
      {picked && (
        <Circle
          center={[picked.lat, picked.lng]}
          radius={150}
          pathOptions={{ color: "#E05A50", fillColor: "#E05A50", fillOpacity: 0.15, dashArray: "4 4" }}
        />
      )}
    </MapContainer>
  );
}
