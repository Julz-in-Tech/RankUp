import { ArrowLeft, Bookmark, BookmarkCheck, Building2, Clock, Flag, Globe, MapPin, MapPinOff, Navigation, Phone } from "lucide-react";
import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { useSavedPlaces, useSavePlace, useSession } from "../../api/auth";
import { ApiError } from "../../api/client";
import { usePlace } from "../../api/queries";
import { useOrigin } from "../../app/OriginContext";
import { LazyMapView } from "../../components/map/LazyMapView";
import { CategoryIcon } from "../../components/map/categoryStyle";
import { VerificationDetails } from "../../components/ui/Badges";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { directionsUrl, distanceBetween, formatDistance } from "../../lib/format";
import { useWalkingNavigation } from "./useWalkingNavigation";
import { WalkingDirections } from "./WalkingDirections";

function hoursText(hours: unknown): string | null {
  if (hours && typeof hours === "object" && "summary" in hours && typeof hours.summary === "string") {
    return hours.summary;
  }
  return null;
}

export function PlaceDetailPage() {
  const { placeId } = useParams();
  const navigate = useNavigate();
  const { data: place, isPending, isError, error, refetch } = usePlace(placeId);
  const { origin } = useOrigin();
  // Hooks run before the loading/error returns below, so they take "maybe a place".
  const walk = useWalkingNavigation(place?.location ?? null);
  const mapPlaces = useMemo(() => (place ? [place] : []), [place]);

  if (isPending) return <LoadingState />;
  if (isError) {
    return error instanceof ApiError && error.status === 404 ? (
      <EmptyState title="We couldn't find this place">
        It may have been removed. <Link to="/nearby" className="link">Search nearby transport</Link>
      </EmptyState>
    ) : (
      <ErrorState message={error.message} onRetry={() => refetch()} />
    );
  }

  const hours = hoursText(place.operating_hours);
  const distance = origin && place.location ? distanceBetween(origin.coords, place.location) : null;
  const isRank = place.category.code === "taxi_rank";
  const where = place.area?.name ?? place.address_text;

  return (
    <article className="mx-auto max-w-3xl space-y-5">
      <button type="button" onClick={() => navigate(-1)} className="link inline-flex items-center gap-1">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
      </button>

      <header className="flex items-start gap-4">
        <CategoryIcon iconKey={place.category.icon_key} />
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-fg sm:text-[32px]">{place.name}</h1>
          <p className="mt-1 text-fg-2">
            {place.category.name}
            {where && ` · ${where}`}
          </p>
          <SaveButton placeId={place.id} name={place.name} />
        </div>
      </header>

      {place.location ? (
        <div className={`overflow-hidden rounded-card-lg border border-line ${walk.route ? "h-80 sm:h-[28rem]" : "h-56 sm:h-64"}`}>
          <LazyMapView
            origin={origin?.coords ?? null}
            places={mapPlaces}
            selectedId={place.id}
            onSelect={() => undefined}
            route={walk.route}
            livePosition={walk.position}
          />
        </div>
      ) : (
        <p role="note" className="flex items-start gap-2 rounded-card border border-caution-400/30 bg-caution-400/10 px-4 py-3 text-caution-300">
          <MapPinOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          Location not mapped. We haven't mapped where this rank is yet, so we can't give directions. Ask someone
          nearby or a taxi driver.
        </p>
      )}

      {(place.location || place.address_text) && (
        <div className="space-y-4">
          <dl className="space-y-1">
            {distance !== null && origin && (
              <div className="flex items-center gap-2 text-fg">
                <dt className="sr-only">Distance</dt>
                <MapPin className="h-4 w-4 text-fg-3" aria-hidden="true" />
                <dd>
                  <span className="num font-semibold">{formatDistance(distance)}</span>{" "}
                  <span className="text-fg-2">
                    from {origin.kind === "device" ? "you" : origin.label} (straight line)
                  </span>
                </dd>
              </div>
            )}
            {place.address_text && (
              <div className="flex items-center gap-2 text-fg-2">
                <dt className="sr-only">Address</dt>
                <Building2 className="h-4 w-4 text-fg-3" aria-hidden="true" />
                <dd>{place.address_text}</dd>
              </div>
            )}
          </dl>
          {place.location && (
            <a href={directionsUrl(place.location)} target="_blank" rel="noopener noreferrer" className="btn-primary w-full py-3 text-base sm:w-auto">
              <Navigation className="h-5 w-5" aria-hidden="true" /> Get directions
              <span className="sr-only">(opens your maps app)</span>
            </a>
          )}
        </div>
      )}

      {place.location && <WalkingDirections nav={walk} placeName={place.name} />}

      <section className="card">
        <h2 className="mb-3 text-lg font-semibold text-fg">How reliable is this?</h2>
        <VerificationDetails verification={place.verification} />
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-semibold text-fg">More information</h2>
        {place.description && <p className="text-fg">{place.description}</p>}
        {(hours || place.contact_phone || place.website) && (
          <ul className="space-y-2 text-fg">
            {hours && (
              <li className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-fg-3" aria-hidden="true" /> {hours}
              </li>
            )}
            {place.contact_phone && (
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-fg-3" aria-hidden="true" />
                <a className="link" href={`tel:${place.contact_phone}`}>{place.contact_phone}</a>
              </li>
            )}
            {place.website && /^https?:\/\//i.test(place.website) && (
              <li className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-fg-3" aria-hidden="true" />
                <a className="link" href={place.website} target="_blank" rel="noopener noreferrer">Website</a>
              </li>
            )}
          </ul>
        )}
        {!hours && (
          <p className="text-sm text-fg-3">Opening hours and contact details are shown only once they've been checked.</p>
        )}
        {isRank && (
          <div className="rounded-btn border border-line bg-white/5 p-3">
            <h3 className="font-semibold text-fg">Destinations from this rank</h3>
            <p className="mt-1 text-fg-2">
              We haven't verified the routes from this rank yet. Ask a rank marshal which queue to join, and always
              confirm the destination with the driver before you get in.
            </p>
          </div>
        )}
      </section>

      <p className="flex items-center gap-2 text-sm text-fg-2">
        <Flag className="h-4 w-4" aria-hidden="true" />
        Something wrong here? Reporting incorrect information will be available soon.
      </p>
    </article>
  );
}

/** Signed-in passengers can keep a place in "My account → Saved places" (D10). */
function SaveButton({ placeId, name }: { placeId: string; name: string }) {
  const session = useSession();
  const signedIn = Boolean(session.data);
  const saved = useSavedPlaces(signedIn);
  const save = useSavePlace();
  if (!signedIn) return null;
  const already = saved.data?.some((p) => p.place?.id === placeId) || save.isSuccess;
  return (
    <button
      type="button"
      className="chip mt-2 inline-flex items-center gap-1.5"
      aria-pressed={already}
      disabled={already || save.isPending}
      onClick={() => save.mutate({ label: name.slice(0, 60), place_id: placeId })}
    >
      {already ? <BookmarkCheck className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
      {already ? "Saved" : "Save"}
    </button>
  );
}
