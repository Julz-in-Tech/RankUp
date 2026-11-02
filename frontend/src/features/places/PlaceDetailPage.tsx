import { ArrowLeft, Clock, Flag, Globe, MapPinOff, Navigation, Phone } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApiError } from "../../api/client";
import { usePlace } from "../../api/queries";
import { LazyMapView } from "../../components/map/LazyMapView";
import { CategoryIcon } from "../../components/map/categoryStyle";
import { VerificationDetails } from "../../components/ui/Badges";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { directionsUrl } from "../../lib/format";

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
  const isRank = place.category.code === "taxi_rank";

  return (
    <article className="mx-auto max-w-3xl space-y-5">
      <button type="button" onClick={() => navigate(-1)} className="link inline-flex items-center gap-1">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
      </button>

      <header className="flex items-start gap-4">
        <CategoryIcon iconKey={place.category.icon_key} />
        <div>
          <h1 className="text-2xl font-bold text-white">{place.name}</h1>
          <p className="text-slate-300">
            {place.category.name}
            {place.area && ` · ${place.area.name}`}
          </p>
        </div>
      </header>

      {place.location ? (
        <a href={directionsUrl(place.location)} target="_blank" rel="noopener noreferrer" className="btn-primary w-full sm:w-auto">
          <Navigation className="h-4 w-4" aria-hidden="true" /> Get directions
          <span className="sr-only">(opens your maps app)</span>
        </a>
      ) : (
        <p role="note" className="flex items-start gap-2 rounded-xl bg-caution-400/10 px-3 py-2 text-caution-300">
          <MapPinOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          We haven't mapped where this rank is yet, so we can't give directions. Ask someone nearby or a taxi driver.
        </p>
      )}

      <section className="card space-y-3">
        <h2 className="font-semibold text-white">Details</h2>
        {place.address_text && <p className="text-slate-200">{place.address_text}</p>}
        {place.description && <p className="text-slate-200">{place.description}</p>}
        <ul className="space-y-2 text-slate-200">
          {hours && (
            <li className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" /> {hours}
            </li>
          )}
          {place.contact_phone && (
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <a className="link" href={`tel:${place.contact_phone}`}>{place.contact_phone}</a>
            </li>
          )}
          {place.website && /^https?:\/\//i.test(place.website) && (
            <li className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <a className="link" href={place.website} target="_blank" rel="noopener noreferrer">Website</a>
            </li>
          )}
        </ul>
        {!hours && (
          <p className="text-sm text-slate-400">Opening hours and contact details are shown only once they've been checked.</p>
        )}
      </section>

      {isRank && (
        <section className="card space-y-2">
          <h2 className="font-semibold text-white">Destinations from this rank</h2>
          <p className="text-slate-200">
            We haven't verified the routes from this rank yet. Ask a rank marshal which queue to join, and always
            confirm the destination with the driver before you get in.
          </p>
        </section>
      )}

      <section className="card">
        <h2 className="mb-3 font-semibold text-white">How reliable is this?</h2>
        <VerificationDetails verification={place.verification} />
      </section>

      {place.location && (
        <div className="h-64 overflow-hidden rounded-2xl border border-white/10">
          <LazyMapView origin={null} places={[place]} selectedId={place.id} onSelect={() => undefined} />
        </div>
      )}

      <p className="flex items-center gap-2 text-sm text-slate-300">
        <Flag className="h-4 w-4" aria-hidden="true" />
        Something wrong here? Reporting will be available soon.
      </p>
    </article>
  );
}
