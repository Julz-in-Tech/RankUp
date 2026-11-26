/**
 * Walk trail (docs/features/18-walk-trail.md): see how far you've walked, whether
 * you're walking or riding, and get a walking route back to where you started.
 * Everything stays on your phone, and only while this page is open.
 */
import { CarTaxiFront, Footprints, Loader2, Lock, Play, Route as RouteIcon, Square, Timer, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";

import { LazyMapView } from "../../components/map/LazyMapView";
import { PageHeader } from "../../components/ui/States";
import { distanceBetween, formatDistance } from "../../lib/format";
import { formatElapsed, movement, trailDistance } from "../../lib/walkTrail";
import { useWalkTrail } from "./useWalkTrail";

const MOVEMENT_TEXT = {
  walking: { label: "Walking", Icon: Footprints },
  vehicle: { label: "In a vehicle", Icon: CarTaxiFront },
  still: { label: "Standing still", Icon: Footprints },
  unknown: { label: "Working it out…", Icon: Loader2 },
} as const;

/** Re-renders once a second while recording, so the timer moves. */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

export function WalkTrailPage() {
  const walk = useWalkTrail();
  const recording = walk.status === "recording" || walk.status === "starting";
  const now = useNow(recording);
  const here = walk.trail.at(-1) ?? null;
  const start = walk.trail[0] ?? null;
  const distance = trailDistance(walk.trail);
  const elapsed = walk.startedAt ? (walk.stoppedAt ?? now) - walk.startedAt : 0;
  const fromStart = here && start ? distanceBetween(here, start) : 0;
  const how = MOVEMENT_TEXT[movement(walk.trail)];

  return (
    <>
      <PageHeader
        title="Walk trail"
        intro="See how far you've walked, and get guided back to where you started if you're not sure of the way."
      />

      <div className="space-y-4">
        {(walk.status === "idle" || walk.status === "denied" || walk.status === "unavailable") && (
          <section className="card space-y-4" aria-labelledby="walk-start-title">
            <h2 id="walk-start-title" className="text-lg font-semibold text-fg">
              Start a walk
            </h2>
            <ul className="space-y-2 text-fg-2">
              <li className="flex gap-2">
                <RouteIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden="true" /> Your path is drawn on the
                map as you walk, with the distance and time.
              </li>
              <li className="flex gap-2">
                <Undo2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden="true" />
                <span>
                  Tap <strong className="text-fg">Guide me back</strong> any time for a walking route to your starting point.
                </span>
              </li>
              <li className="flex gap-2">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden="true" /> Private: your walk stays on this
                phone, only while this page is open, and is forgotten when you stop.
              </li>
            </ul>
            {walk.status === "denied" && (
              <p role="alert" className="text-sm text-caution-300">
                Location is off for this site. Allow location in your browser settings, then try again.
              </p>
            )}
            {walk.status === "unavailable" && (
              <p role="alert" className="text-sm text-caution-300">
                We couldn't get your location. Move to an open spot and try again.
              </p>
            )}
            <button type="button" className="btn-primary" onClick={walk.start}>
              <Play className="h-4 w-4" aria-hidden="true" /> Start walk
            </button>
          </section>
        )}

        {walk.status !== "idle" && walk.status !== "denied" && walk.status !== "unavailable" && (
          <>
            <dl className="grid grid-cols-3 gap-2" aria-label="Your walk">
              <Stat label="Distance" value={formatDistance(distance) || "0 m"} />
              <Stat label="Time" value={formatElapsed(elapsed)} Icon={Timer} />
              <Stat label="From start" value={formatDistance(fromStart) || "0 m"} />
            </dl>

            {recording && (
              <p className="flex items-center gap-2 text-sm text-fg-2" role="status">
                <how.Icon className={`h-4 w-4 text-accent-300 ${how.label.startsWith("Working") ? "animate-spin" : ""}`} aria-hidden="true" />
                {walk.status === "starting" ? "Finding your location…" : how.label}
                {how.label === "In a vehicle" && " – the trail keeps recording, but distances are for the whole trip."}
              </p>
            )}

            <div className="surface h-[22rem] overflow-hidden rounded-card sm:h-[28rem]">
              <LazyMapView
                origin={start}
                places={[]}
                selectedId={null}
                onSelect={() => undefined}
                trail={walk.trail}
                route={walk.routeBack}
                livePosition={recording ? here : null}
              />
            </div>

            {walk.routeBack && (
              <p className="card text-sm text-fg" role="status">
                Walking route back to your start: <strong>{formatDistance(walk.routeBack.distance_m)}</strong>. Follow the mauve line.
              </p>
            )}
            {walk.routeError && (
              <p role="alert" className="text-sm text-danger-300">
                {walk.routeError}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {recording ? (
                <>
                  <button type="button" className="btn-primary" onClick={() => void walk.guideBack()} disabled={walk.trail.length < 2 || walk.routeLoading}>
                    {walk.routeLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Undo2 className="h-4 w-4" aria-hidden="true" />}
                    Guide me back
                  </button>
                  <button type="button" className="btn-secondary" onClick={walk.stop}>
                    <Square className="h-4 w-4" aria-hidden="true" /> Stop
                  </button>
                </>
              ) : (
                <button type="button" className="btn-primary" onClick={walk.reset}>
                  <Play className="h-4 w-4" aria-hidden="true" /> New walk
                </button>
              )}
            </div>
            {walk.status === "stopped" && (
              <p className="text-sm text-fg-3">
                Walk finished. Nothing was saved; this summary disappears when you leave the page.
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}

function Stat({ label, value, Icon }: { label: string; value: string; Icon?: typeof Timer }) {
  return (
    <div className="card p-3">
      <dt className="flex items-center gap-1 text-xs text-fg-3">
        {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
        {label}
      </dt>
      <dd className="num mt-1 text-lg font-semibold text-fg">{value}</dd>
    </div>
  );
}
