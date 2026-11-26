import { Component, lazy, Suspense, type ReactNode } from "react";

import { LoadingState } from "../ui/States";
import type { MapViewProps } from "./MapView";

const MapView = lazy(() => import("./MapView"));

/** If the map can't load (slow network, blocked tiles), the list still works. */
export class MapErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div role="alert" className="flex h-full items-center justify-center p-6 text-center text-fg-2">
          The map couldn't load. You can still use the list.
        </div>
      );
    }
    return this.props.children;
  }
}

export function LazyMapView(props: MapViewProps) {
  return (
    <MapErrorBoundary>
      <Suspense fallback={<LoadingState label="Loading map…" />}>
        <MapView {...props} />
      </Suspense>
    </MapErrorBoundary>
  );
}
