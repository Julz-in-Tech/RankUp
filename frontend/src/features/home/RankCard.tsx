/**
 * The sheet that opens when you tap a taxi rank on the home map: where its taxis go and
 * what each trip costs, one row per destination, a big pink destination next to its fare
 * (owner's request and reference, 2026-12-07). Fares are the approved passenger-reported
 * ones (D25), so the sheet says they are not confirmed.
 */
import { Footprints, Van, X } from "lucide-react";
import { Link } from "react-router-dom";

import { useRankFares } from "../../api/queries";
import type { Place } from "../../api/types";
import { formatDistance } from "../../lib/format";

export function RankCard({ place, onClose }: { place: Place; onClose: () => void }) {
  const isRank = place.category?.code === "taxi_rank";
  const fares = useRankFares(isRank ? place.id : undefined);
  const rows = fares.data ?? [];

  return (
    <section
      className="pointer-events-auto rounded-3xl border border-line bg-ink-950 p-4 shadow-[0_-4px_24px_rgba(20,33,61,0.14)] sm:max-w-md"
      aria-label={`Selected: ${place.name}`}
    >
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-ink-700" aria-hidden="true" />
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold text-fg">{place.name}</p>
          <p className="text-sm text-fg-2">{formatDistance(place.distance_m) || place.address_text}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-full bg-ink-800 p-1.5 text-fg-2 hover:text-fg">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {isRank && rows.length > 0 && (
        <>
          <ul className="mt-4 max-h-56 space-y-2 overflow-y-auto" aria-label="Where taxis go from here">
            {rows.map((fare) => (
              <li key={fare.id} className="flex items-center gap-2">
                <Van className="h-7 w-7 shrink-0 text-fg-3" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate rounded-xl bg-accent-500 px-4 py-3 text-center font-semibold text-ink-950">
                  {fare.destination_label}
                </span>
                <span className="num w-20 shrink-0 rounded-xl border-2 border-accent-500 py-2.5 text-center font-bold text-accent-300">
                  R{Math.round(fare.amount)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-fg-3">Reported fares. Check with the driver.</p>
        </>
      )}
      {isRank && fares.isSuccess && rows.length === 0 && (
        <p className="mt-3 rounded-xl bg-ink-800 px-3 py-3 text-sm text-fg-2">No fares yet. Ask the rank marshal.</p>
      )}

      <Link to={`/places/${place.id}`} className="btn-primary mt-3 w-full">
        <Footprints className="h-4 w-4" aria-hidden="true" /> Walk there
      </Link>
    </section>
  );
}
