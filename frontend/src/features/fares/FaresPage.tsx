/**
 * Fares (docs/features/19-fares.md): official published fares (with source and effective
 * date), and minibus-taxi fares reported by the RankUp team and passengers (D25),
 * always labelled "not confirmed".
 */
import { ArrowLeftRight, Clock, ExternalLink, Info, Wallet } from "lucide-react";
import { useState } from "react";

import { useFares } from "../../api/queries";
import type { FareTable } from "../../api/types";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "../../components/ui/States";
import { formatDate } from "../../lib/format";
import { TaxiFares } from "./TaxiFares";

/** Gautrain's peak windows (from its fares sheet): weekdays 06:00–08:30 and 15:00–18:30, all day on weekends. */
export function isGautrainPeak(at: Date): boolean {
  const day = at.getDay();
  if (day === 0 || day === 6) return true;
  const minutes = at.getHours() * 60 + at.getMinutes();
  return (minutes >= 6 * 60 && minutes < 8 * 60 + 30) || (minutes >= 15 * 60 && minutes < 18 * 60 + 30);
}

const rand = (value: number) => `R${value % 1 === 0 ? value.toFixed(0) : value.toFixed(2)}`;

export function FaresPage() {
  const fares = useFares();
  return (
    <>
      <PageHeader title="Fares" intro="What a trip costs, from the operators' own published fares, so you can have the right amount ready." />
      <div className="space-y-6">
        {fares.isPending ? (
          <LoadingState label="Loading fares…" />
        ) : fares.error ? (
          <ErrorState message={fares.error.message} onRetry={() => void fares.refetch()} />
        ) : fares.data.length === 0 ? (
          <EmptyState title="No fares loaded yet." />
        ) : (
          fares.data.map((table) => <FareCalculator key={table.id} table={table} />)
        )}

        <TaxiFares />

        <p className="flex items-start gap-2 text-sm text-fg-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Rea Vaya: we couldn't check the current fares on Rea Vaya's own website, so we don't show any. Fares are based on distance and
          you pay with a Rea Vaya card.
        </p>
      </div>
    </>
  );
}

function FareCalculator({ table }: { table: FareTable }) {
  const stations = table.stations;
  const [from, setFrom] = useState(stations.includes("Park") ? "Park" : (stations[0] ?? ""));
  const [to, setTo] = useState(stations.includes("Sandton") ? "Sandton" : (stations[1] ?? ""));
  const fare = table.fares.find((f) => (f.from_label === from && f.to_label === to) || (f.from_label === to && f.to_label === from));
  const peakNow = isGautrainPeak(new Date());

  return (
    <section className="card space-y-4" aria-labelledby={`fares-${table.id}`}>
      <header className="space-y-1">
        <h2 id={`fares-${table.id}`} className="flex items-center gap-2 text-lg font-semibold text-fg">
          <Wallet className="h-5 w-5 text-accent-300" aria-hidden="true" /> {table.operator}
        </h2>
        <p className="text-sm text-fg-2">{table.product}</p>
      </header>

      <div className="grid grid-cols-[1fr,auto,1fr] items-end gap-2">
        <StationSelect id={`from-${table.id}`} label="From" value={from} onChange={setFrom} stations={stations} />
        <button
          type="button"
          className="mb-1 rounded-full p-2 text-fg-3 hover:bg-white/10 hover:text-fg"
          aria-label="Swap stations"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
        >
          <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />
        </button>
        <StationSelect id={`to-${table.id}`} label="To" value={to} onChange={setTo} stations={stations} />
      </div>

      {from === to ? (
        <p className="text-fg-2">Choose two different stations.</p>
      ) : fare ? (
        <dl className="grid grid-cols-2 gap-2" aria-live="polite">
          <FareBox label="Peak" value={rand(fare.peak)} active={peakNow} />
          <FareBox label="Off-peak" value={rand(fare.off_peak)} active={!peakNow} />
        </dl>
      ) : (
        <p className="text-fg-2">No published fare for this pair.</p>
      )}
      <p className="flex items-center gap-1.5 text-sm text-fg-2">
        <Clock className="h-4 w-4 text-fg-3" aria-hidden="true" />
        Right now it's <strong className="text-fg">{peakNow ? "peak" : "off-peak"}</strong> time.
      </p>

      <ul className="list-disc space-y-1 pl-5 text-sm text-fg-2 marker:text-fg-3">
        {(table.rules as string[]).map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <p className="text-xs text-fg-3">
        Fares effective {formatDate(table.effective_from)}. Source:{" "}
        {table.source.url ? (
          <a href={table.source.url} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1">
            {table.source.name} <ExternalLink className="h-3 w-3" aria-label="(opens in a new tab)" />
          </a>
        ) : (
          table.source.name
        )}
        . Check the operator if you're unsure.
      </p>
    </section>
  );
}

function StationSelect({
  id,
  label,
  value,
  onChange,
  stations,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  stations: string[];
}) {
  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="text-sm font-semibold text-fg">
        {label}
      </label>
      <select id={id} className="input px-3 py-2.5" value={value} onChange={(e) => onChange(e.target.value)}>
        {stations.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </div>
  );
}

function FareBox({ label, value, active }: { label: string; value: string; active: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${active ? "border-accent-400/50 bg-accent-400/10" : "border-line bg-white/[0.03]"}`}>
      <dt className="text-xs text-fg-3">
        {label}
        {active && <span className="ml-1 font-semibold text-accent-300">· now</span>}
      </dt>
      <dd className="num mt-0.5 text-2xl font-bold text-fg">{value}</dd>
    </div>
  );
}
