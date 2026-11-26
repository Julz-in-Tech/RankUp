/**
 * Taxi fares (docs/features/19-fares.md, D25): what passengers and the RankUp team
 * reported paying, always labelled "not confirmed", plus a form to add a fare you paid.
 * Passenger fares are checked by a moderator before anyone else sees them.
 */
import { CarTaxiFront, CheckCircle2, Loader2, Plus, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { ApiError } from "../../api/client";
import { usePlaces, useSubmitTaxiFare, useTaxiFares } from "../../api/queries";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { formatDate } from "../../lib/format";

const rand = (value: number) => `R${value % 1 === 0 ? value.toFixed(0) : value.toFixed(2)}`;
const TAXI_PLACES = ["taxi_rank", "taxi_stop", "long_distance_bus_terminal"];

export function TaxiFares() {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const fares = useTaxiFares(query);
  const [adding, setAdding] = useState(false);

  return (
    <section className="card space-y-4" aria-labelledby="taxi-fares-title">
      <header className="space-y-1">
        <h2 id="taxi-fares-title" className="flex items-center gap-2 text-lg font-semibold text-fg">
          <CarTaxiFront className="h-5 w-5 text-accent-300" aria-hidden="true" /> Minibus taxi fares
        </h2>
        <p className="text-sm text-fg-2">
          Reported by passengers and the RankUp team, not by the taxi associations. Fares change, so always check with the driver.
          Most taxis take cash only: keep small change ready.
        </p>
      </header>

      <form
        className="flex gap-2"
        role="search"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setQuery(draft.trim());
        }}
      >
        <label htmlFor="taxi-fare-q" className="sr-only">
          Where are you going?
        </label>
        <input
          id="taxi-fare-q"
          className="input flex-1 px-3 py-2.5"
          placeholder="Where are you going? e.g. Sandton"
          value={draft}
          maxLength={80}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="btn-secondary" aria-label="Search fares">
          <Search className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {fares.isPending ? (
        <LoadingState label="Loading taxi fares…" />
      ) : fares.error ? (
        <ErrorState message={fares.error.message} onRetry={() => void fares.refetch()} />
      ) : fares.data.length === 0 ? (
        <EmptyState title={query ? `No fares to "${query}" yet.` : "No taxi fares yet."}>
          Paid a fare recently? Add it below so the next passenger knows.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line" aria-label="Taxi fares">
          {fares.data.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block font-medium text-fg">
                  <Link to={`/places/${f.origin.id}`} className="hover:underline">
                    {f.origin.name}
                  </Link>{" "}
                  <span className="text-fg-3">→</span> {f.destination_label}
                </span>
                <span className="block text-xs text-fg-3">
                  Reported {formatDate(f.reported_on)} · {f.source}
                </span>
              </span>
              <span className="num shrink-0 text-xl font-bold text-fg">{rand(f.amount)}</span>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <AddFareForm onClose={() => setAdding(false)} />
      ) : (
        <button type="button" className="btn-primary" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Add a fare you paid
        </button>
      )}
    </section>
  );
}

function AddFareForm({ onClose }: { onClose: () => void }) {
  const submit = useSubmitTaxiFare();
  const [rankText, setRankText] = useState("");
  const [rank, setRank] = useState<{ id: string; name: string } | null>(null);
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");
  const ranks = usePlaces({ origin: null, radiusM: 0, categories: TAXI_PLACES, text: rank ? "" : rankText });

  if (submit.isSuccess) {
    return (
      <div className="space-y-2 rounded-xl border border-verified-300/25 bg-verified-400/10 p-3" role="status">
        <p className="flex items-center gap-2 font-semibold text-fg">
          <CheckCircle2 className="h-5 w-5 text-verified-300" aria-hidden="true" /> Thank you
        </p>
        <p className="text-sm text-fg-2">{submit.data.detail}</p>
        <button type="button" className="btn-ghost px-0" onClick={onClose}>
          Done
        </button>
      </div>
    );
  }

  const error = submit.error instanceof ApiError ? submit.error : null;
  const message =
    error?.status === 429
      ? "You've added several fares today. Please try again tomorrow."
      : (error?.fieldErrors.amount?.[0] ?? error?.fieldErrors.origin_place_id?.[0] ?? error?.fieldErrors.destination?.[0] ?? error?.message);

  return (
    <form
      className="space-y-3 rounded-xl border border-line bg-white/[0.03] p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (rank) submit.mutate({ origin_place_id: rank.id, destination: destination.trim(), amount: amount.trim() });
      }}
    >
      <p className="font-semibold text-fg">Add a fare you paid</p>
      <div className="space-y-1">
        <label htmlFor="fare-rank" className="text-sm font-medium text-fg">
          From which rank?
        </label>
        {rank ? (
          <p className="flex items-center justify-between rounded-xl bg-white/[0.05] px-3 py-2 text-fg">
            {rank.name}
            <button type="button" className="link text-sm" onClick={() => setRank(null)}>
              Change
            </button>
          </p>
        ) : (
          <>
            <input id="fare-rank" className="input px-3 py-2.5" placeholder="Type a rank, e.g. Bree" value={rankText} onChange={(e) => setRankText(e.target.value)} />
            {rankText.trim().length >= 2 && (
              <ul className="max-h-40 overflow-y-auto rounded-xl border border-line" aria-label="Matching ranks">
                {ranks.data?.results.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="w-full px-3 py-2 text-left text-sm text-fg hover:bg-white/10" onClick={() => setRank({ id: p.id, name: p.name })}>
                      {p.name}
                    </button>
                  </li>
                ))}
                {ranks.data && ranks.data.results.length === 0 && <li className="px-3 py-2 text-sm text-fg-3">No rank found with that name.</li>}
              </ul>
            )}
          </>
        )}
      </div>
      <div className="grid grid-cols-[1fr,7rem] gap-2">
        <div className="space-y-1">
          <label htmlFor="fare-dest" className="text-sm font-medium text-fg">
            To
          </label>
          <input id="fare-dest" className="input px-3 py-2.5" placeholder="e.g. Sandton" required minLength={2} maxLength={80} value={destination} onChange={(e) => setDestination(e.target.value)} />
        </div>
        <div className="space-y-1">
          <label htmlFor="fare-amount" className="text-sm font-medium text-fg">
            Fare (R)
          </label>
          <input id="fare-amount" className="input num px-3 py-2.5" inputMode="decimal" placeholder="22" required pattern="\d{1,4}(\.\d{1,2})?" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
      </div>
      {message && (
        <p role="alert" className="text-sm text-danger-300">
          {message}
        </p>
      )}
      <p className="text-xs text-fg-3">Our team checks every fare before it's shown. Nothing about you is shown with it.</p>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={!rank || submit.isPending}>
          {submit.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Send fare
        </button>
        <button type="button" className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}
