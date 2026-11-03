import { ChevronRight, MapPinOff, Navigation } from "lucide-react";
import { Link } from "react-router-dom";

import type { Place } from "../../api/types";
import { CategoryIcon } from "../../components/map/categoryStyle";
import { TestDataBadge, UnmappedBadge, VerificationBadge } from "../../components/ui/Badges";
import { directionsUrl, formatDistance } from "../../lib/format";

const STATUS_TEXT: Record<string, string> = {
  temporarily_closed: "Temporarily closed",
  closed: "Closed",
};

interface PlaceCardProps {
  place: Place;
  selected?: boolean;
  onSelect?: (id: string) => void;
  /** Small version (Home): the whole card opens the details, no action buttons. */
  compact?: boolean;
}

/** Where the place is, in words: its area, or the address when there is no area. */
function whereText(place: Place) {
  return place.area?.name ?? place.address_text;
}

function Summary({ place }: { place: Place }) {
  return (
    <>
      <CategoryIcon iconKey={place.category.icon_key} />
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold leading-snug text-fg">{place.name}</h3>
        <p className="text-sm text-fg-2">
          {place.category.name}
          {whereText(place) && ` · ${whereText(place)}`}
        </p>
        {place.distance_m !== null && (
          <p className="num mt-0.5 text-sm font-medium text-fg">{formatDistance(place.distance_m)} away</p>
        )}
        {place.status && STATUS_TEXT[place.status] && (
          <p className="mt-1 text-sm font-medium text-danger-300">{STATUS_TEXT[place.status]}</p>
        )}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <VerificationBadge verification={place.verification} />
          {!place.location && <UnmappedBadge />}
          {place.verification.is_dev_fixture && <TestDataBadge />}
        </div>
      </div>
    </>
  );
}

export function PlaceCard({ place, selected = false, onSelect, compact = false }: PlaceCardProps) {
  if (compact) {
    return (
      <Link
        to={`/places/${place.id}`}
        className="surface flex items-start gap-3 rounded-card p-4 transition hover:border-brand-500/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      >
        <Summary place={place} />
        <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-fg-3" aria-hidden="true" />
      </Link>
    );
  }

  return (
    <article
      className={`surface rounded-card p-4 transition ${selected ? "border-brand-300/60 bg-brand-500/10 shadow-glow" : "hover:border-white/20 hover:bg-white/[0.07]"}`}
      onClick={() => onSelect?.(place.id)}
    >
      <div className="flex items-start gap-3">
        <Summary place={place} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2 pl-[52px]">
        <Link to={`/places/${place.id}`} className="btn-secondary" onClick={(e) => e.stopPropagation()}>
          Details <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        {place.location ? (
          <a
            href={directionsUrl(place.location)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
            onClick={(e) => e.stopPropagation()}
          >
            <Navigation className="h-4 w-4" aria-hidden="true" /> Directions
            <span className="sr-only">(opens your maps app)</span>
          </a>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-1 text-sm text-fg-3">
            <MapPinOff className="h-4 w-4" aria-hidden="true" /> No directions yet
          </span>
        )}
      </div>
    </article>
  );
}
