import { Crosshair, Loader2, MapPin, X } from "lucide-react";
import { useEffect } from "react";

import { useOrigin } from "../../app/OriginContext";
import { AreaSearch } from "../../components/search/AreaSearch";
import { GEOLOCATION_MESSAGES, useGeolocation } from "../../hooks/useGeolocation";
import { addRecentSearch } from "../../lib/recentSearches";

/** "Where are you starting from?" — device location (with consent) or a searched area. */
export function LocationPicker() {
  const { origin, setOrigin } = useOrigin();
  const { state, request } = useGeolocation();

  useEffect(() => {
    if (state.status === "success") {
      setOrigin({ coords: state.coords, label: "Your current location", kind: "device" });
    }
  }, [state, setOrigin]);

  const problem =
    state.status === "denied" || state.status === "unavailable" || state.status === "unsupported"
      ? GEOLOCATION_MESSAGES[state.status]
      : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <AreaSearch
            label="Search for a suburb, township or landmark"
            placeholder="Search a place, e.g. Braamfontein"
            onSelect={(area) => {
              addRecentSearch({ id: area.id, name: area.name });
              setOrigin({ coords: area.centroid, label: area.name, kind: "area" });
            }}
          />
        </div>
        <button type="button" onClick={request} className="btn-primary" disabled={state.status === "locating"}>
          {state.status === "locating" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Crosshair className="h-4 w-4" aria-hidden="true" />
          )}
          Use my location
        </button>
      </div>

      {problem && (
        <p role="status" className="rounded-xl bg-info-400/10 px-3 py-2 text-sm text-info-300">
          {problem}
        </p>
      )}

      {origin && (
        <p className="flex items-center gap-2 text-sm text-slate-200">
          <MapPin className="h-4 w-4 text-brand-300" aria-hidden="true" />
          Showing results near <strong>{origin.label}</strong>
          <button
            type="button"
            onClick={() => setOrigin(null)}
            className="ml-1 inline-flex items-center rounded-full p-1 text-slate-400 hover:bg-white/10"
            aria-label="Clear starting point"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </p>
      )}
    </div>
  );
}
