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

  function toggleCategory(code: string) {
    setChosenCategories((current) =>
      current.includes(code) ? current.filter((c) => c !== code) : [...current, code],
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
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            id="name-search"
            type="search"
            maxLength={100}
            value={nameText}
            onChange={(e) => setNameText(e.target.value)}
            placeholder={nameSearch.placeholder}
            className="w-full rounded-2xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 shadow-sm placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/30"
          />
        </div>
      )}

      {/* Filters */}
      <div className="space-y-2">
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">Distance</legend>
          <span className="mr-1 text-sm font-medium text-slate-600" aria-hidden="true">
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
          <fieldset className="flex gap-2 overflow-x-auto pb-1">
            <legend className="sr-only">Transport types</legend>
            {allCategories.map((category) => (
              <button
                key={category.code}
                type="button"
                aria-pressed={chosenCategories.includes(category.code)}
                onClick={() => toggleCategory(category.code)}
                className="chip shrink-0"
              >
                {category.name}
              </button>
            ))}
          </fieldset>
        )}
      </div>

      {/* Map / list toggle (mobile only; desktop shows both side by side) */}
      {ready && (
        <div className="flex rounded-xl bg-slate-100 p-1 lg:hidden" role="group" aria-label="Choose view">
          {(["list", "map"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium text-slate-600 aria-pressed:bg-white aria-pressed:text-slate-900 aria-pressed:shadow"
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
              <p className="text-sm text-slate-600" aria-live="polite">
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
            className={`${view === "list" ? "hidden lg:block" : ""} h-[65vh] overflow-hidden rounded-2xl border border-slate-200 lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)]`}
          >
            <LazyMapView origin={origin?.coords ?? null} places={results} selectedId={selectedId} onSelect={select} />
          </section>
        </div>
      )}
    </div>
  );
}
