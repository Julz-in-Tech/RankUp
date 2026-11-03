import { CarTaxiFront, ChevronRight, Crosshair, Hand, History, Loader2, MapPinned, Shield, X } from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import { Link, useNavigate } from "react-router-dom";

import { apiGet } from "../../api/client";
import { usePlaces } from "../../api/queries";
import type { Area } from "../../api/types";
import { useOrigin } from "../../app/OriginContext";
import { LogoMark } from "../../components/brand/Logo";
import { AreaSearch } from "../../components/search/AreaSearch";
import { EmptyState } from "../../components/ui/States";
import { GEOLOCATION_MESSAGES, useGeolocation } from "../../hooks/useGeolocation";
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  type RecentSearch,
} from "../../lib/recentSearches";
import { PlaceCard } from "../nearby/PlaceCard";

const QUICK_ACCESS: { to: string; title: string; text: string; Icon: ComponentType<{ className?: string }> }[] = [
  { to: "/nearby", title: "Nearby Transport", text: "Buses, trains and more around you", Icon: MapPinned },
  { to: "/ranks", title: "Taxi Ranks", text: "Find a rank near you or anywhere", Icon: CarTaxiFront },
  { to: "/signals", title: "Stop a Taxi", text: "Local hand signals", Icon: Hand },
  { to: "/safety", title: "Safety Centre", text: "Travel tips and emergency help", Icon: Shield },
];

export function HomePage() {
  const navigate = useNavigate();
  const { origin, setOrigin } = useOrigin();
  const { state, request } = useGeolocation();
  const [recent, setRecent] = useState<RecentSearch[]>(() => getRecentSearches());

  useEffect(() => {
    if (state.status === "success") {
      setOrigin({ coords: state.coords, label: "Your current location", kind: "device" });
      navigate("/nearby");
    }
  }, [state, setOrigin, navigate]);

  function goToArea(area: Area) {
    setRecent(addRecentSearch({ id: area.id, name: area.name }));
    setOrigin({ coords: area.centroid, label: area.name, kind: "area" });
    navigate("/nearby");
  }

  async function reopen(search: RecentSearch) {
    // We stored only the name and id, so look the area up again.
    try {
      const matches = await apiGet<Area[]>("/areas/search", { q: search.name });
      const area = matches.find((a) => a.id === search.id) ?? matches[0];
      if (area) goToArea(area);
    } catch {
      navigate("/nearby");
    }
  }

  const problem =
    state.status === "denied" || state.status === "unavailable" || state.status === "unsupported"
      ? GEOLOCATION_MESSAGES[state.status]
      : null;

  return (
    <div className="space-y-10">
      {/* Hero: welcome + search, the most important thing on the screen. */}
      <section className="glass relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500/30 via-white/[0.03] to-accent-500/10 px-5 py-10 sm:px-10 sm:py-14">
        <div className="absolute -right-10 -top-10 opacity-[0.06] mix-blend-luminosity" aria-hidden="true">
          <LogoMark className="h-64 w-64" />
        </div>
        <div className="relative max-w-2xl space-y-5">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-accent-300">Welcome to RankUp</p>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">Where are you heading?</h1>
            <p className="text-lg text-fg-2">Find transport, explore nearby ranks and plan your journey.</p>
          </div>
          <AreaSearch
            size="lg"
            label="Search for a suburb, township or landmark"
            placeholder="Suburb, township or landmark…"
            onSelect={goToArea}
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={request}
              disabled={state.status === "locating"}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-accent-500 px-5 py-3 font-semibold text-ink-950 shadow-[0_8px_30px_-8px_rgba(245,158,11,0.6)] hover:bg-accent-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-400/50 disabled:opacity-70"
            >
              {state.status === "locating" ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Crosshair className="h-5 w-5" aria-hidden="true" />
              )}
              Use my current location
            </button>
            <p className="text-xs text-fg-2">We only use your location to find what's near you. It is never saved.</p>
          </div>
          {problem && (
            <p role="status" className="rounded-xl bg-white/10 px-3 py-2 text-sm text-fg">
              {problem}
            </p>
          )}
        </div>
      </section>

      {/* Quick access */}
      <section aria-labelledby="quick-title">
        <h2 id="quick-title" className="sr-only">
          Quick access
        </h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {QUICK_ACCESS.map(({ to, title, text, Icon }) => (
            <li key={to}>
              <Link
                to={to}
                className="glass group flex h-full flex-col gap-3 rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-brand-300/40 hover:bg-white/[0.07] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400/30 to-brand-600/20 text-brand-200 ring-1 ring-inset ring-brand-300/20">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold text-fg">{title}</span>
                  <span className="hidden text-sm text-fg-2 sm:block">{text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {origin && <NearbyPreview />}

      {recent.length > 0 && (
        <section aria-labelledby="recent-title" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="recent-title" className="flex items-center gap-2 text-xl font-semibold text-fg">
              <History className="h-5 w-5 text-fg-3" aria-hidden="true" /> Recent searches
            </h2>
            <button
              type="button"
              className="link inline-flex items-center gap-1 text-sm"
              onClick={() => {
                clearRecentSearches();
                setRecent([]);
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" /> Clear
            </button>
          </div>
          <ul className="flex flex-wrap gap-2">
            {recent.map((search) => (
              <li key={search.id}>
                <button type="button" className="chip" onClick={() => reopen(search)}>
                  {search.name}
                </button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-fg-3">Saved only on this device.</p>
        </section>
      )}
    </div>
  );
}

function NearbyPreview() {
  const { origin } = useOrigin();
  const { data, isSuccess } = usePlaces({ origin: origin!.coords, radiusM: 5_000, categories: [] });
  const closest = data?.results.slice(0, 3) ?? [];
  const where = origin!.label === "Your current location" ? "you" : origin!.label;

  return (
    <section aria-labelledby="preview-title" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="preview-title" className="text-xl font-semibold text-fg">
          Nearby {where}
        </h2>
        {closest.length > 0 && (
          <Link to="/nearby" className="link inline-flex items-center gap-1 text-sm">
            See all <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      {closest.length > 0 ? (
        <ul className="grid gap-3 md:grid-cols-3">
          {closest.map((place) => (
            <li key={place.id}>
              <PlaceCard place={place} compact />
            </li>
          ))}
        </ul>
      ) : (
        isSuccess && (
          <EmptyState title="Nothing mapped within 5 km yet">
            Try <Link to="/nearby" className="link">a bigger distance</Link>, or search another area.
          </EmptyState>
        )
      )}
    </section>
  );
}
