import { List, Map as MapIcon, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { MAX_PAGE_SIZE, useCategories, usePlaces } from "../../api/queries";
import { useOrigin } from "../../app/OriginContext";
import { LazyMapView } from "../../components/map/LazyMapView";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { LocationPicker } from "./LocationPicker";
import { PlaceCard } from "./PlaceCard";

export const RADIUS_OPTIONS = [
  { label: "1 km", value: 1_000 },
  { label: "5 km", value: 5_000 },
  { label: "10 km", value: 10_000 },
  { label: "20 km", value: 20_000 },
  { label: "All", value: 50_000 }, // the server's maximum (decision D12)
];

/**
 * The transport filter shows four simple groups instead of every category.
 * "Other transport" is everything the API returns that isn't in the first three,
 * so a new category added on the server still appears without a frontend change.
 */
const NAMED_GROUPS = [
  { label: "Taxi rank", codes: ["taxi_rank", "taxi_stop"] },
  { label: "Bus", codes: ["bus_station", "bus_stop", "long_distance_bus_terminal"] },
  { label: "Gautrain", codes: ["gautrain_station", "gautrain_bus_stop"] },
];

function transportGroups(allCodes: string[]) {
  const named = new Set(NAMED_GROUPS.flatMap((g) => g.codes));
  return [
    ...NAMED_GROUPS.map((g) => ({ ...g, codes: g.codes.filter((c) => allCodes.includes(c)) })),
    { label: "Other transport", codes: allCodes.filter((c) => !named.has(c)) },
  ].filter((g) => g.codes.length > 0);
}

interface TransportExplorerProps {
  /** Fix the categories (e.g. ["taxi_rank"]) and hide the category filter. */
  fixedCategories?: string[];
  /** Show a "search by name" box (Rank Finder). */
  nameSearch?: { label: string; placeholder: string };
}

/**
 * Shared by "Nearby Transport" and "Find a Taxi Rank": pick a starting point,
 * filter, then see results on a map and in a distance-sorted list.
 */
export function TransportExplorer({ fixedCategories, nameSearch }: TransportExplorerProps) {
  const { origin } = useOrigin();
  const [radiusM, setRadiusM] = useState(5_000);
  const [chosenCategories, setChosenCategories] = useState<string[]>([]);
  const [nameText, setNameText] = useState("");
  const [debouncedName, setDebouncedName] = useState("");
  const [view, setView] = useState<"list" | "map">("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedName(nameText), 300);
    return () => clearTimeout(timer);
  }, [nameText]);

  const categories = fixedCategories ?? chosenCategories;
  const { data: allCategories } = useCategories();
  const places = usePlaces({ origin: origin?.coords ?? null, radiusM, categories, text: debouncedName });
  const results = places.data?.results ?? [];
  const searchingByName = debouncedName.trim().length >= 2;
  const ready = origin !== null || searchingByName;

  const select = useCallback((id: string) => setSelectedId(id), []);

  function toggleGroup(codes: string[]) {
    setChosenCategories((current) =>
      codes.every((c) => current.includes(c)) ? current.filter((c) => !codes.includes(c)) : [...current, ...codes],
    );
  }

  return (
    <div className="space-y-4">
      <LocationPicker />

      {nameSearch && (
        <div className="relative">
          <label htmlFor="name-search" className="sr-only">
            {nameSearch.label}
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-fg-3" aria-hidden="true" />
          <input
            id="name-search"
            type="search"
            maxLength={100}
            value={nameText}
            onChange={(e) => setNameText(e.target.value)}
            placeholder={nameSearch.placeholder}
            className="input py-2.5 pl-10 pr-3"
          />
        </div>
      )}

      {/* Filters */}
      <div className="space-y-2">
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">Distance</legend>
          <span className="mr-1 text-sm font-medium text-fg-2" aria-hidden="true">
            Within
          </span>
          {RADIUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={radiusM === option.value}
              onClick={() => setRadiusM(option.value)}
              className="chip"
              disabled={!origin}
              title={!origin ? "Choose a starting point first" : undefined}
            >
              {option.label}
            </button>
          ))}
        </fieldset>

        {!fixedCategories && allCategories && (
          <fieldset className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <legend className="sr-only">Transport types</legend>
            {transportGroups(allCategories.map((c) => c.code)).map((group) => (
              <button
                key={group.label}
                type="button"
                aria-pressed={group.codes.every((c) => chosenCategories.includes(c))}
                onClick={() => toggleGroup(group.codes)}
                className="chip shrink-0"
              >
                {group.label}
              </button>
            ))}
          </fieldset>
        )}
      </div>

      {/* Map / list toggle (mobile only; desktop shows both side by side) */}
      {ready && (
        <div className="flex rounded-btn border border-line bg-white/[0.03] p-1 lg:hidden" role="group" aria-label="Choose view">
          {(["list", "map"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className="flex flex-1 items-center justify-center gap-2 rounded-[8px] py-2 text-sm font-medium text-fg-2 aria-pressed:bg-white/15 aria-pressed:text-fg aria-pressed:shadow-glass"
            >
              {v === "list" ? <List className="h-4 w-4" aria-hidden="true" /> : <MapIcon className="h-4 w-4" aria-hidden="true" />}
              {v === "list" ? "List" : "Map"}
            </button>
          ))}
        </div>
      )}

      {!ready && (
        <EmptyState title="Choose where to start">
          Tap <strong>Use my location</strong> or search for a suburb, township or landmark.
        </EmptyState>
      )}

      {ready && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,420px),1fr]">
          <section aria-label="Results" className={`${view === "map" ? "hidden lg:block" : ""} space-y-3`}>
            {places.isPending && <LoadingState label="Finding transport…" />}
            {places.isError && <ErrorState message={places.error.message} onRetry={() => places.refetch()} />}
            {places.isSuccess && results.length === 0 && (
              <EmptyState title="Nothing found here yet">
                {origin ? "Try a bigger distance, or a different transport type. " : ""}
                We only list places that are in our database. More areas are being added.
              </EmptyState>
            )}
            {results.length > 0 && (
              <p className="num text-sm text-fg-2" aria-live="polite">
                {places.data!.count > results.length
                  ? `Showing the closest ${MAX_PAGE_SIZE} of ${places.data!.count} places`
                  : `${places.data!.count} ${places.data!.count === 1 ? "place" : "places"} found`}
              </p>
            )}
            <ul className="space-y-3">
              {results.map((place) => (
                <li key={place.id}>
                  <PlaceCard place={place} selected={place.id === selectedId} onSelect={select} />
                </li>
              ))}
            </ul>
          </section>

          <section
            aria-label="Map"
            className={`${view === "list" ? "hidden lg:block" : ""} h-[65vh] overflow-hidden rounded-card-lg border border-line lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)]`}
          >
            <LazyMapView origin={origin?.coords ?? null} places={results} selectedId={selectedId} onSelect={select} />
          </section>
        </div>
      )}
    </div>
  );
}
