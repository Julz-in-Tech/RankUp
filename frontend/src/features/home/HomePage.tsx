import { ArrowRight, CarTaxiFront, Crosshair, Hand, History, Loader2, MapPinned, ShieldAlert, X } from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import { Link, useNavigate } from "react-router-dom";

import { apiGet } from "../../api/client";
import { usePlaces } from "../../api/queries";
import type { Area } from "../../api/types";
import { useOrigin } from "../../app/OriginContext";
import { LogoMark } from "../../components/brand/Logo";
import { AreaSearch } from "../../components/search/AreaSearch";
import { GEOLOCATION_MESSAGES, useGeolocation } from "../../hooks/useGeolocation";
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  type RecentSearch,
} from "../../lib/recentSearches";
import { PlaceCard } from "../nearby/PlaceCard";

const SHORTCUTS: { to: string; title: string; text: string; Icon: ComponentType<{ className?: string }> }[] = [
  { to: "/ranks", title: "Find a taxi rank", text: "Ranks near you or anywhere", Icon: CarTaxiFront },
  { to: "/nearby", title: "Find transport", text: "Buses, trains, metered taxis…", Icon: MapPinned },
  { to: "/signals", title: "How to stop a taxi", text: "Hand signals by destination", Icon: Hand },
  { to: "/e-hailing", title: "Pickup restrictions", text: "E-hailing pickup info", Icon: ShieldAlert },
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
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-brand-700 px-5 py-10 text-white sm:px-10 sm:py-14">
        <div className="absolute -right-10 -top-10 opacity-10" aria-hidden="true">
          <LogoMark className="h-64 w-64" />
        </div>
        <div className="relative max-w-2xl space-y-5">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Where are you going today?</h1>
          <p className="text-lg text-brand-100">Find taxi ranks and nearby transport, and travel with confidence.</p>
          <div className="text-slate-900">
            <AreaSearch
              size="lg"
              label="Search for a suburb, township or landmark"
              placeholder="Try Johannesburg CBD, Soweto, Sandton…"
              onSelect={goToArea}
            />
          </div>
          <button
            type="button"
            onClick={request}
            disabled={state.status === "locating"}
            className="inline-flex items-center gap-2 rounded-full bg-accent-500 px-5 py-3 font-semibold text-slate-900 shadow hover:bg-accent-400 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-400/50 disabled:opacity-70"
          >
            {state.status === "locating" ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair className="h-5 w-5" aria-hidden="true" />
            )}
            Use my current location
          </button>
          {problem && (
            <p role="status" className="rounded-xl bg-white/10 px-3 py-2 text-sm">
              {problem}
            </p>
          )}
          <p className="text-xs text-brand-100">
            We only use your location to find what's near you. It is never saved.
          </p>
        </div>
      </section>

      {/* Shortcuts */}
      <section aria-labelledby="shortcuts-title">
        <h2 id="shortcuts-title" className="sr-only">
          Shortcuts
        </h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {SHORTCUTS.map(({ to, title, text, Icon }) => (
            <li key={to}>
              <Link
                to={to}
                className="group flex h-full flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-brand-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold text-slate-900">{title}</span>
                  <span className="block text-sm text-slate-600">{text}</span>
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
            <h2 id="recent-title" className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <History className="h-5 w-5 text-slate-500" aria-hidden="true" /> Recent searches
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
          <p className="text-xs text-slate-500">Saved only on this device.</p>
        </section>
      )}

      <section className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-slate-900">Travel safely</h2>
          <p className="text-slate-600">Safety notices and how to report a problem.</p>
        </div>
        <Link to="/safety" className="btn-secondary">
          Safety centre <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}

function NearbyPreview() {
  const { origin } = useOrigin();
  const { data } = usePlaces({ origin: origin!.coords, radiusM: 5_000, categories: [] });
  const closest = data?.results.slice(0, 3) ?? [];
  if (closest.length === 0) return null;

  return (
    <section aria-labelledby="preview-title" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="preview-title" className="text-lg font-semibold text-slate-900">
          Nearby {origin!.label === "Your current location" ? "you" : origin!.label}
        </h2>
        <Link to="/nearby" className="link text-sm">
          See all
        </Link>
      </div>
      <ul className="grid gap-3 md:grid-cols-3">
        {closest.map((place) => (
          <li key={place.id}>
            <PlaceCard place={place} />
          </li>
        ))}
      </ul>
    </section>
  );
}
