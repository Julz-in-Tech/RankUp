import { ChevronRight, MapPinOff, Navigation } from "lucide-react";
import { Link } from "react-router-dom";

import type { Place } from "../../api/types";
import { CategoryIcon } from "../../components/map/categoryStyle";
import { TestDataBadge, VerificationBadge } from "../../components/ui/Badges";
import { directionsUrl, formatDistance } from "../../lib/format";

const STATUS_TEXT: Record<string, string> = {
  temporarily_closed: "Temporarily closed",
  closed: "Closed",
};

interface PlaceCardProps {
  place: Place;
  selected?: boolean;
  onSelect?: (id: string) => void;
}

export function PlaceCard({ place, selected = false, onSelect }: PlaceCardProps) {
  return (
    <article
      className={`glass rounded-2xl p-4 transition ${selected ? "border-brand-300/60 bg-brand-500/10 shadow-glow" : "hover:border-white/20 hover:bg-white/[0.07]"}`}
      onClick={() => onSelect?.(place.id)}
    >
      <div className="flex items-start gap-3">
        <CategoryIcon iconKey={place.category.icon_key} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold leading-snug text-white">{place.name}</h3>
            {place.distance_m !== null && (
              <span className="shrink-0 text-sm font-semibold text-brand-300">{formatDistance(place.distance_m)}</span>
            )}
          </div>
          <p className="text-sm text-slate-300">
            {place.category.name}
            {place.area && ` · ${place.area.name}`}
          </p>
          {place.status && STATUS_TEXT[place.status] && (
            <p className="mt-1 text-sm font-medium text-danger-300">{STATUS_TEXT[place.status]}</p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <VerificationBadge verification={place.verification} />
            {place.verification.is_dev_fixture && <TestDataBadge />}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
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
              <span className="inline-flex items-center gap-1.5 px-1 text-sm text-slate-400">
                <MapPinOff className="h-4 w-4" aria-hidden="true" /> Location not mapped yet
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
