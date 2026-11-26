import { lazy, Suspense } from "react";

import { MapErrorBoundary } from "../../components/map/LazyMapView";
import { LoadingState } from "../../components/ui/States";
import type { AlertsMapProps } from "./AlertsMap";

const AlertsMap = lazy(() => import("./AlertsMap"));

export function LazyAlertsMap(props: AlertsMapProps) {
  return (
    <MapErrorBoundary>
      <Suspense fallback={<LoadingState label="Loading map…" />}>
        <AlertsMap {...props} />
      </Suspense>
    </MapErrorBoundary>
  );
}
