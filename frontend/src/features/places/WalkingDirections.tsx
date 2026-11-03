import { CheckCircle2, Footprints, Loader2, Navigation, Route, Square, X } from "lucide-react";

import { AddressLine } from "../../components/location/AddressLine";
import { formatDistance } from "../../lib/format";
import { distanceToNextTurn, formatDuration, remainingDistance } from "../../lib/navigation";
import type { WalkingNavigation } from "./useWalkingNavigation";

/** Average walking pace used for "time left" while walking (metres per second). */
const WALKING_SPEED = 1.3;

export function WalkingDirections({ nav, placeName }: { nav: WalkingNavigation; placeName: string }) {
  const { mode, route, error, position, stepIndex, rerouting, startLabel } = nav;

  return (
    <section className="card space-y-4" aria-labelledby="walk-title">
      <h2 id="walk-title" className="flex items-center gap-2 text-lg font-semibold text-fg">
        <Footprints className="h-5 w-5 text-brand-300" aria-hidden="true" /> Walk there
      </h2>

      {mode === "idle" && (
        <>
          <p className="text-fg-2">See the walking route on the map, then follow it step by step.</p>
          <button type="button" onClick={nav.showRoute} className="btn-secondary">
            <Route className="h-4 w-4" aria-hidden="true" /> Show walking route
          </button>
        </>
      )}

      {mode === "loading" && (
        <p role="status" className="flex items-center gap-2 text-fg-2">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Planning your walk…
        </p>
      )}

      {mode === "preview" && route && (
        <>
          <p className="text-fg">
            <span className="num text-xl font-semibold">{formatDistance(route.distance_m)}</span>
            <span className="text-fg-2"> · about {formatDuration(route.duration_s)} on foot, from {startLabel}</span>
          </p>
          {startLabel === "your location" && route.path[0] && <AddressLine point={route.path[0]} prefix="Starting near" />}
          <ol className="max-h-64 space-y-1.5 overflow-y-auto pr-1 text-sm">
            {route.steps.map((step, index) => (
              <li key={index} className="flex gap-3 rounded-xl bg-white/[0.04] px-3 py-2">
                <span className="num w-5 shrink-0 text-fg-3">{index + 1}.</span>
                <span className="flex-1 text-fg">{step.instruction}</span>
                {step.distance_m > 0 && <span className="num shrink-0 text-fg-2">{formatDistance(step.distance_m)}</span>}
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={nav.start} className="btn-primary">
              <Navigation className="h-4 w-4" aria-hidden="true" /> Start walking
            </button>
            <button type="button" onClick={nav.clear} className="btn-secondary">
              <X className="h-4 w-4" aria-hidden="true" /> Hide route
            </button>
          </div>
          <p className="text-xs text-fg-3">{route.attribution}. Walking routes are a guide: use crossings and stay alert.</p>
        </>
      )}

      {mode === "navigating" && (
        <div className="space-y-3" aria-live="polite">
          {!position || !route ? (
            <p role="status" className="flex items-center gap-2 text-fg-2">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Finding your location…
            </p>
          ) : (
            <>
              <div className="rounded-2xl bg-gradient-to-br from-brand-500/30 to-brand-600/10 p-4 ring-1 ring-inset ring-brand-300/30">
                <p className="text-sm text-fg-2">
                  {rerouting ? "Finding a new route…" : `In ${formatDistance(distanceToNextTurn(route, position, stepIndex))}`}
                </p>
                <p className="text-2xl font-bold leading-snug text-white">
                  {route.steps[stepIndex + 1]?.instruction ?? `Walk to ${placeName}`}
                </p>
              </div>
              <RemainingLine metres={remainingDistance(route, position, stepIndex)} />
            </>
          )}
          <button type="button" onClick={nav.stop} className="btn-secondary">
            <Square className="h-4 w-4" aria-hidden="true" /> Stop
          </button>
          <p className="text-xs text-fg-3">
            Your location is only followed while this is on, and is never saved. Keep your phone out of sight when you
            can.
          </p>
        </div>
      )}

      {mode === "arrived" && (
        <div className="space-y-3">
          <p role="status" className="flex items-center gap-2 text-lg font-semibold text-verified-300">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> You've arrived at {placeName}
          </p>
          <p className="text-fg-2">Confirm your destination with the driver or rank marshal before you board.</p>
          <button type="button" onClick={nav.clear} className="btn-secondary">
            Done
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-danger-400/10 px-3 py-2 text-sm text-danger-300">
          {error}
        </p>
      )}
    </section>
  );
}

function RemainingLine({ metres }: { metres: number }) {
  return (
    <p className="num text-fg-2">
      {formatDistance(metres)} left · about {formatDuration(metres / WALKING_SPEED)}
    </p>
  );
}
