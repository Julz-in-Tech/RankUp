/**
 * Home: a full-screen map with your location and the taxi ranks around you
 * (docs/features/01-home.md). Options to the rest of the app sit along the bottom;
 * the map view switcher (street, satellite, hybrid, terrain) is in the top-right corner.
 *
 * Location (decision D22, owner's request): the map asks for your position as soon as it
 * opens, with high accuracy, and drops a pin exactly where you are. If you say no, or it
 * can't be found, the map shows the ranks around Johannesburg CBD and you can search instead.
 * Your position stays in memory only and is never stored or sent anywhere but the nearby query.
 */
import {
  Crosshair,
  History,
  Loader2,
  Megaphone,
  ThumbsDown,
  ThumbsUp,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { apiGet } from "../../api/client";
import { useAlerts, usePlaces, useVoteOnAlert } from "../../api/queries";
import type { Alert, Area, Place } from "../../api/types";
import { useOrigin } from "../../app/OriginContext";
import { NAV_ITEMS } from "../../app/navigation";
import { alertStyle } from "../../components/map/alertStyle";
import {
  DEFAULT_CENTRE,
  DEFAULT_CENTRE_LABEL,
} from "../../components/map/defaults";
import { LazyMapView } from "../../components/map/LazyMapView";
import { RankCard } from "./RankCard";
import { AreaSearch } from "../../components/search/AreaSearch";
import {
  GEOLOCATION_MESSAGES,
  useGeolocation,
  type GeolocationState,
} from "../../hooks/useGeolocation";
import {
  distanceBetween,
  formatDistance,
  formatTimeAgo,
} from "../../lib/format";
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  type RecentSearch,
} from "../../lib/recentSearches";

/** Taxi ranks within this distance are shown on the map. */
const RANK_RADIUS_M = 10_000;
const TAXI_RANKS = ["taxi_rank"];
/** A new GPS fix closer than this to the current one is treated as the same place. */
const SAME_PLACE_M = 50;
/** One empty list for "nothing yet", so the map's memoised markers see the same value each render. */
const NO_PLACES: Place[] = [];
const NO_ALERTS: Alert[] = [];

/** The options along the bottom of the map, most used first. */
const OPTION_PATHS = [
  "/ranks",
  "/nearby",
  "/routes",
  "/walk-trail",
  "/alerts",
  "/e-hailing",
  "/signals",
  "/fares",
  "/safety",
];
const OPTIONS = OPTION_PATHS.map((path) =>
  NAV_ITEMS.find((item) => item.to === path)!,
);

export function HomePage() {
  const { origin, setOrigin } = useOrigin();
  const { state, request } = useGeolocation({ highAccuracy: true });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentSearch[]>(() =>
    getRecentSearches(),
  );

  // Find the user as soon as the map opens (unless they already chose an area to look at).
  // The ref keeps it to one request even when React runs the effect twice (StrictMode).
  const askedOnOpen = useRef(false);
  useEffect(() => {
    if (askedOnOpen.current) return;
    askedOnOpen.current = true;
    if (!origin) request();
    // Only when the page opens: afterwards the user decides with the buttons.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Each location answer is used once, so choosing an area later doesn't snap back to the device.
  const usedFix = useRef<GeolocationState | null>(null);
  useEffect(() => {
    if (state.status !== "success" || usedFix.current === state) return;
    usedFix.current = state;
    // A new fix close to the one the ranks are already for (e.g. "Find me" again) only moves
    // the pin: no new requests and no map jump for a few metres of GPS drift.
    if (
      origin?.kind === "device" &&
      distanceBetween(origin.coords, state.coords) < SAME_PLACE_M
    )
      return;
    setOrigin({
      coords: state.coords,
      label: "Your current location",
      kind: "device",
    });
  }, [state, origin, setOrigin]);

  // Johannesburg CBD is used only once location has failed (denied, unavailable, timed out or
  // unsupported). It then stays, so a "Try again" that is still searching keeps the CBD ranks.
  const locationFailed =
    state.status === "denied" ||
    state.status === "unavailable" ||
    state.status === "unsupported";
  const [fallback, setFallback] = useState(false);
  if (locationFailed && !fallback) setFallback(true);

  // While the first GPS fix is on its way there is no centre yet, so nothing is requested:
  // no CBD ranks and alerts that are thrown away a moment later.
  const centre = origin?.coords ?? (fallback ? DEFAULT_CENTRE : null);
  const ranks = usePlaces({
    origin: centre,
    radiusM: RANK_RADIUS_M,
    categories: TAXI_RANKS,
  });
  // Only results for THIS centre are shown. The previous area's ranks (kept by the shared query
  // while new ones load) are not, so the ranks, the map and the status line always match.
  const ranksReady = ranks.isSuccess && !ranks.isPlaceholderData;
  const places = ranksReady ? ranks.data.results : NO_PLACES;
  const selected = places.find((p) => p.id === selectedId) ?? null;
  // Live alerts around the same point, like reports on Waze (refreshed every minute).
  const alerts = useAlerts(centre);
  const selectedAlert =
    alerts.data?.find((a) => a.id === selectedAlertId) ?? null;

  // Stable functions (state setters never change), so the map's memoised markers aren't
  // rebuilt and their click handlers re-bound on every render of this page.
  const selectRank = useCallback((id: string) => {
    setSelectedAlertId(null);
    setSelectedId(id);
  }, []);
  const selectAlert = useCallback((id: string) => {
    setSelectedId(null);
    setSelectedAlertId(id);
  }, []);

  function chooseArea(area: Area) {
    setRecent(addRecentSearch({ id: area.id, name: area.name }));
    setSelectedId(null);
    setOrigin({ coords: area.centroid, label: area.name, kind: "area" });
  }

  async function reopen(search: RecentSearch) {
    // Only the name and id are stored (D10), so the area is looked up again.
    try {
      const matches = await apiGet<Area[]>("/areas/search", { q: search.name });
      const area = matches.find((a) => a.id === search.id) ?? matches[0];
      if (area) chooseArea(area);
    } catch {
      // Offline or the area is gone: the map simply stays where it is.
    }
  }

  // While a rank or alert sheet is open on a phone, the floating "Ask RankUp" button steps
  // aside so it doesn't cover the sheet's buttons (see .assistant-fab in index.css).
  const sheetOpen = Boolean(selected || selectedAlert);
  useEffect(() => {
    if (!sheetOpen) return;
    document.body.dataset.sheetOpen = "true";
    return () => {
      delete document.body.dataset.sheetOpen;
    };
  }, [sheetOpen]);

  const where = origin
    ? origin.kind === "device"
      ? "you"
      : origin.label
    : DEFAULT_CENTRE_LABEL;
  const problem =
    state.status === "denied" ||
    state.status === "unavailable" ||
    state.status === "unsupported"
      ? GEOLOCATION_MESSAGES[state.status]
      : null;
  const usingDevice = origin?.kind === "device";
  const accuracyM =
    state.status === "success" ? Math.round(state.accuracyM) : null;
  // The pin follows the newest fix, even one too close to the last to reload the ranks.
  const pin = usingDevice
    ? state.status === "success"
      ? state.coords
      : origin.coords
    : null;

  return (
    <div className="map-home relative w-full overflow-hidden">
      <h1 className="sr-only">Taxi ranks near {where}</h1>

      {/* The map fills the whole screen behind everything else. */}
      <div className="absolute inset-0">
        <LazyMapView
          origin={origin?.coords ?? null}
          places={places}
          selectedId={selectedId}
          onSelect={selectRank}
          alerts={alerts.data ?? NO_ALERTS}
          selectedAlertId={selectedAlertId}
          onSelectAlert={selectAlert}
          onFindMe={request}
          locating={state.status === "locating"}
          userPosition={pin}
          userAccuracyM={accuracyM}
          hideFullScreen
          showLabels
        />
      </div>

      {/* Top: search and what the map is showing. Leaves room for the map controls on the right. */}
      <div className="pointer-events-none absolute left-3 right-16 top-3 z-[1000] space-y-2 sm:max-w-md">
        <div className="pointer-events-auto glass-solid rounded-2xl p-1.5">
          <AreaSearch
            label="Search for a suburb, township or landmark"
            placeholder="Where are you? Search an area…"
            onSelect={chooseArea}
          />
        </div>
        <div
          className="pointer-events-auto glass-solid flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl px-3 py-1.5 text-xs text-fg sm:text-sm"
          role="status"
          aria-label="Map status"
        >
          {!centre ? (
            <>
              <Loader2
                className="h-4 w-4 animate-spin text-fg-3"
                aria-hidden="true"
              />{" "}
              Finding where you are…
            </>
          ) : ranks.isError ? (
            <span className="text-danger-300">{ranks.error.message}</span>
          ) : !ranksReady ? (
            <>
              <Loader2
                className="h-4 w-4 animate-spin text-fg-3"
                aria-hidden="true"
              />{" "}
              Finding taxi ranks near <strong>{where}</strong>…
            </>
          ) : (
            <span>
              <strong>{places.length}</strong>{" "}
              {places.length === 1 ? "taxi rank" : "taxi ranks"} within{" "}
              {RANK_RADIUS_M / 1000} km of <strong>{where}</strong>
              {(alerts.data?.length ?? 0) > 0 && (
                <span className="text-caution-300">
                  {" "}
                  · {alerts.data!.length} live{" "}
                  {alerts.data!.length === 1 ? "alert" : "alerts"}
                </span>
              )}
            </span>
          )}
          {!usingDevice && (
            <button
              type="button"
              onClick={request}
              disabled={state.status === "locating"}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent-500 px-3 py-1 font-semibold text-ink-950 hover:bg-accent-300 disabled:opacity-70"
            >
              {state.status === "locating" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Crosshair className="h-4 w-4" aria-hidden="true" />
              )}
              {state.status === "denied" || state.status === "unavailable"
                ? "Try again"
                : "Show my location"}
            </button>
          )}
          {problem && <p className="w-full text-fg-2">{problem}</p>}
        </div>
        {!origin && recent.length > 0 && (
          <div
            className="pointer-events-auto flex flex-wrap items-center gap-1.5"
            aria-label="Recent searches"
          >
            <History className="h-4 w-4 text-fg-3" aria-hidden="true" />
            {recent.map((search) => (
              <button
                key={search.id}
                type="button"
                className="chip glass-solid py-1 text-xs"
                onClick={() => void reopen(search)}
              >
                {search.name}
              </button>
            ))}
            <button
              type="button"
              className="text-xs text-fg-3 underline-offset-2 hover:underline"
              onClick={() => {
                clearRecentSearches();
                setRecent([]);
              }}
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Report: the main action on a traffic map (like Waze). Opens Live Alerts with your spot ready. */}
      {!selected && !selectedAlert && (
        <Link
          to="/alerts"
          className="absolute bottom-[4.75rem] left-3 z-[1000] inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-3 font-semibold text-ink-950 shadow-glass transition hover:bg-brand-400 md:bottom-20"
        >
          <Megaphone className="h-5 w-5" aria-hidden="true" /> Report
        </Link>
      )}

      {/* Bottom: the rank or alert you tapped (if any), then the options (tablet and desktop only:
          on phones the bottom bar itself holds the options, see AppShell). */}
      {/* An open card takes the Report button's place, just above the tab bar (like a bottom sheet). */}
      <div
        className={`pointer-events-none absolute inset-x-3 z-[1000] space-y-2 md:bottom-6 md:right-48 ${
          selected || selectedAlert ? "bottom-[4.75rem]" : "bottom-[8.5rem]"
        }`}
      >
        {selected && (
          <RankCard place={selected} onClose={() => setSelectedId(null)} />
        )}

        {selectedAlert && (
          <AlertCard
            alert={selectedAlert}
            onClose={() => setSelectedAlertId(null)}
          />
        )}

        <nav
          aria-label="Options"
          className="pointer-events-auto hidden md:block"
        >
          <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {OPTIONS.map(({ to, label, short, Icon }) => (
              <li key={to} className="shrink-0">
                <Link
                  to={to}
                  aria-label={label}
                  className="glass-solid flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-fg transition hover:border-brand-300/50 hover:text-white"
                >
                  <Icon className="h-4 w-4 text-brand-300" aria-hidden="true" />
                  {short === "Walk Trail" ? "Walking Trails" : label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}

/** The live alert you tapped: what, when, how many agree, and a quick "still there" / "it's over". */
function AlertCard({ alert, onClose }: { alert: Alert; onClose: () => void }) {
  const vote = useVoteOnAlert();
  const { Icon, bg } = alertStyle(alert.alert_type);
  return (
    <section
      className="pointer-events-auto glass-solid flex items-start gap-3 rounded-2xl p-3 sm:max-w-md"
      aria-label={`Live alert: ${alert.alert_type_label}`}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-950"
        style={{ background: bg }}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="font-semibold text-fg">{alert.alert_type_label}</p>
        <p className="text-sm text-fg-2">
          {formatTimeAgo(alert.reported_at)}
          {alert.distance_m !== null &&
            ` · ${formatDistance(alert.distance_m)} away`}{" "}
          · {alert.still_there_count ?? 1}{" "}
          {alert.still_there_count === 1 ? "report" : "reports"}
        </p>
        <p className="flex items-center gap-1 text-xs text-caution-300">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />{" "}
          {alert.status_label}
        </p>
        {vote.isSuccess ? (
          <p className="text-sm text-verified-300">
            Thanks, that helps other passengers.
          </p>
        ) : (
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Is this still happening?"
          >
            <button
              type="button"
              className="chip inline-flex items-center gap-1.5 py-1"
              disabled={vote.isPending}
              onClick={() => vote.mutate({ id: alert.id, vote: "still_there" })}
            >
              <ThumbsUp className="h-4 w-4" aria-hidden="true" /> Still there
            </button>
            <button
              type="button"
              className="chip inline-flex items-center gap-1.5 py-1"
              disabled={vote.isPending}
              onClick={() => vote.mutate({ id: alert.id, vote: "gone" })}
            >
              <ThumbsDown className="h-4 w-4" aria-hidden="true" /> It's over
            </button>
          </div>
        )}
        {vote.error && (
          <p role="alert" className="text-sm text-danger-300">
            {vote.error.message}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="rounded-full p-1 text-fg-3 hover:bg-white/10"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  );
}
