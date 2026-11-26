/**
 * Taxi route finder (docs/features/04-taxi-routes.md).
 * "Where are you going?" + an optional start point → routes from nearby ranks.
 * Every result shows who reported it and how sure we are; nothing is invented here.
 */
import { ArrowRight, Flag, Footprints, Hand, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { useOrigin } from "../../app/OriginContext";
import { useRouteSearch } from "../../api/queries";
import type { Route } from "../../api/types";
import { VerificationDetails } from "../../components/ui/Badges";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "../../components/ui/States";
import { formatDate, formatDistance } from "../../lib/format";
import { LocationPicker } from "../nearby/LocationPicker";
import { reportLink } from "../reports/reportLink";

export function RouteFinderPage() {
  const { origin } = useOrigin();
  const [draft, setDraft] = useState("");
  const [destination, setDestination] = useState("");
  const routes = useRouteSearch(destination, origin?.coords ?? null);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setDestination(draft.trim());
  };

  return (
    <>
      <PageHeader
        title="Taxi routes"
        intro="Tell us where you're going. We'll show which rank has taxis there, starting with ranks closest to you."
      />
      <div className="space-y-6">
        <section className="card space-y-4" aria-labelledby="trip-title">
          <h2 id="trip-title" className="sr-only">
            Your trip
          </h2>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-fg">From (optional)</p>
            <LocationPicker />
          </div>
          <form onSubmit={onSubmit} className="space-y-2">
            <label htmlFor="route-to" className="text-sm font-semibold text-fg">
              Where are you going?
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="route-to"
                className="input flex-1"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="e.g. Rosebank"
                minLength={2}
                maxLength={100}
                required
              />
              <button type="submit" className="btn-primary">
                <Search className="h-4 w-4" aria-hidden="true" /> Find routes
              </button>
            </div>
          </form>
        </section>

        {destination.length >= 2 && (
          <RouteResults
            destination={destination}
            hasOrigin={origin !== null}
            isPending={routes.isPending}
            error={routes.error}
            routes={routes.data}
            onRetry={() => void routes.refetch()}
          />
        )}
      </div>
    </>
  );
}

function RouteResults({
  destination,
  hasOrigin,
  isPending,
  error,
  routes,
  onRetry,
}: {
  destination: string;
  hasOrigin: boolean;
  isPending: boolean;
  error: Error | null;
  routes: Route[] | undefined;
  onRetry: () => void;
}) {
  if (isPending) return <LoadingState label="Finding routes…" />;
  if (error) return <ErrorState message={error.message} onRetry={onRetry} />;
  if (!routes?.length) {
    return (
      <EmptyState title="We haven't verified a taxi route for this trip yet.">
        <p>
          {hasOrigin ? "None of the ranks near your starting point have a route to " : "We have no route to "}
          <strong>{destination}</strong> yet.
        </p>
        <ul className="mt-3 space-y-1">
          <li>
            <Link to="/ranks" className="link">
              Find the nearest taxi rank
            </Link>{" "}
            and ask a rank marshal.
          </li>
          <li>
            <Link to="/nearby" className="link">
              See other transport nearby
            </Link>
          </li>
          <li>
            <Link to={reportLink({ type: "wrong_route_info" })} className="link">
              Tell us a route you know
            </Link>
          </li>
        </ul>
      </EmptyState>
    );
  }
  return (
    <section aria-label="Routes found" className="space-y-3">
      <p className="text-sm text-fg-2">
        {routes.length} {routes.length === 1 ? "route" : "routes"} to <strong className="text-fg">{destination}</strong>
      </p>
      <ul className="space-y-3">
        {routes.map((route) => (
          <li key={route.id}>
            <RouteCard route={route} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RouteCard({ route }: { route: Route }) {
  return (
    <article className="card space-y-3" aria-labelledby={`route-${route.id}`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id={`route-${route.id}`} className="text-lg font-semibold text-fg">
            {route.origin.name} <ArrowRight className="inline h-4 w-4 text-fg-3" aria-label="to" />{" "}
            {route.destination_label}
          </h3>
          {route.origin.address_text && <p className="text-sm text-fg-2">{route.origin.address_text}</p>}
        </div>
        {route.distance_m !== null && (
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-sm text-fg">
            Rank is {formatDistance(route.distance_m)} away
          </span>
        )}
      </header>

      {route.fare && (
        <p className="flex flex-wrap items-baseline gap-x-2 text-fg">
          <span className="num text-2xl font-bold">R{route.fare.amount % 1 === 0 ? route.fare.amount.toFixed(0) : route.fare.amount.toFixed(2)}</span>
          <span className="text-sm text-fg-2">
            fare reported {formatDate(route.fare.reported_on)} · not confirmed, check with the driver
          </span>
        </p>
      )}
      {route.passenger_instructions && <p className="text-fg">{route.passenger_instructions}</p>}
      {route.direction_notes && <p className="text-sm text-fg-2">{route.direction_notes}</p>}
      <p className="flex items-start gap-2 rounded-btn bg-brand-400/10 px-3 py-2 text-sm text-fg">
        <Hand className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
        {route.note}
      </p>

      <VerificationDetails verification={route.verification} />

      <div className="flex flex-wrap gap-2">
        <Link to={`/places/${route.origin.id}`} className="btn-secondary">
          <Footprints className="h-4 w-4" aria-hidden="true" /> Directions to the rank
        </Link>
        <Link to="/signals" className="btn-secondary">
          <Hand className="h-4 w-4" aria-hidden="true" /> How to stop this taxi
        </Link>
        <Link
          to={reportLink({ type: "wrong_route_info", targetType: "route", targetId: route.id })}
          className="btn-ghost"
        >
          <Flag className="h-4 w-4" aria-hidden="true" /> Report wrong info
        </Link>
      </div>
    </article>
  );
}
