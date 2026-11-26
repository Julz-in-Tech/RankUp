/**
 * Live alerts, like on Waze (docs/features/17-live-alerts.md, decision D21).
 *
 * Anyone can say "there's a taxi strike here" and people nearby see it at once.
 * Safeguards: a fixed list of event types (no free text), the location is rounded
 * to ~200 m by the server, alerts expire by themselves, and other people confirm
 * ("still there") or close them ("gone").
 */
import { CheckCircle2, Crosshair, Loader2, MapPin, Megaphone, ThumbsDown, ThumbsUp, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { useOrigin, type Origin } from "../../app/OriginContext";
import { ApiError } from "../../api/client";
import { ALERTS_RADIUS_M, useAlerts, useAlertTypes, useReportAlert, useVoteOnAlert } from "../../api/queries";
import type { Alert, AlertInput, LatLng } from "../../api/types";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "../../components/ui/States";
import { formatDistance, formatTimeAgo } from "../../lib/format";
import { LocationPicker } from "../nearby/LocationPicker";
import { alertStyle } from "../../components/map/alertStyle";
import { LazyAlertsMap } from "./LazyAlertsMap";

const ALERT_RADIUS_KM = ALERTS_RADIUS_M / 1000;

export function AlertsPage() {
  const { origin } = useOrigin();
  const alerts = useAlerts(origin?.coords ?? null);

  return (
    <>
      <PageHeader
        title="Live alerts"
        intro="See strikes, closed roads and closed ranks reported by passengers near you, and report what you see."
      />
      <div className="space-y-6">
        <section className="card space-y-3">
          <LocationPicker />
        </section>

        {!origin ? (
          <EmptyState title="Choose where you are to see alerts nearby.">
            Use your location or search for an area. We show alerts within {ALERT_RADIUS_KM} km.
          </EmptyState>
        ) : (
          <>
            {/* Keyed by the starting point, so a spot tapped near the old one is forgotten. */}
            <MapAndReport key={`${origin.coords.lat},${origin.coords.lng}`} origin={origin} alerts={alerts.data ?? []} />
            <AlertList
              isPending={alerts.isPending}
              error={alerts.error}
              alerts={alerts.data}
              onRetry={() => void alerts.refetch()}
            />
          </>
        )}

        <p className="flex items-start gap-2 text-sm text-fg-3">
          <Users className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Alerts come from passengers and are not checked by RankUp. Locations are rounded to about 200 m, alerts end on
          their own after a few hours, and they disappear sooner when people say they're over.
        </p>
      </div>
    </>
  );
}

function MapAndReport({ origin, alerts }: { origin: Origin; alerts: Alert[] }) {
  // Where a new alert goes: a spot tapped on the map, else your own location (never an area's centre).
  const [tapped, setTapped] = useState<LatLng | null>(null);
  const picked = tapped ?? (origin.kind === "device" ? origin.coords : null);
  return (
    <>
      <div className="surface h-72 overflow-hidden rounded-card sm:h-96" aria-label="Map of live alerts">
        <LazyAlertsMap centre={origin.coords} alerts={alerts} picked={picked} onPick={setTapped} />
      </div>
      <ReportAlertPanel picked={picked} atOwnLocation={tapped === null && origin.kind === "device"} />
    </>
  );
}

function AlertList({
  isPending,
  error,
  alerts,
  onRetry,
}: {
  isPending: boolean;
  error: Error | null;
  alerts: Alert[] | undefined;
  onRetry: () => void;
}) {
  if (isPending) return <LoadingState label="Loading alerts…" />;
  if (error) return <ErrorState message={error.message} onRetry={onRetry} />;
  if (!alerts?.length) {
    return (
      <EmptyState title="No live alerts nearby right now.">
        If something is happening, report it above so other passengers know.
      </EmptyState>
    );
  }
  return (
    <section aria-labelledby="alerts-list-title" className="space-y-3">
      <h2 id="alerts-list-title" className="text-lg font-semibold text-fg">
        {alerts.length} live {alerts.length === 1 ? "alert" : "alerts"} nearby
      </h2>
      <ul className="space-y-3">
        {alerts.map((alert) => (
          <li key={alert.id}>
            <AlertCard alert={alert} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function AlertCard({ alert }: { alert: Alert }) {
  const vote = useVoteOnAlert();
  const [voted, setVoted] = useState<"still_there" | "gone" | null>(null);
  const send = (choice: "still_there" | "gone") => {
    setVoted(choice);
    vote.mutate({ id: alert.id, vote: choice });
  };
  return (
    <article className="card space-y-2" aria-labelledby={`alert-${alert.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-caution-400/10 px-2 py-0.5 text-xs font-medium text-caution-300 ring-1 ring-inset ring-caution-300/25">
          <Users className="h-3.5 w-3.5" aria-hidden="true" /> {alert.status_label}
        </span>
        {alert.distance_m !== null && <span className="text-sm text-fg-2">{formatDistance(alert.distance_m)} away</span>}
      </div>
      <h3 id={`alert-${alert.id}`} className="flex items-center gap-2 text-lg font-semibold text-fg">
        <AlertTypeIcon alertType={alert.alert_type} /> {alert.alert_type_label}
      </h3>
      <p className="text-sm text-fg-2">
        Reported {formatTimeAgo(alert.reported_at)} · last confirmed {formatTimeAgo(alert.last_confirmed_at)} ·{" "}
        {alert.still_there_count ?? 1} {alert.still_there_count === 1 ? "person says" : "people say"} it's still happening
        {(alert.gone_count ?? 0) > 0 && `, ${alert.gone_count} ${alert.gone_count === 1 ? "says" : "say"} it's over`}
      </p>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Is this still happening?">
        <button type="button" className="chip inline-flex items-center gap-1.5" aria-pressed={voted === "still_there"} onClick={() => send("still_there")} disabled={vote.isPending}>
          <ThumbsUp className="h-4 w-4" aria-hidden="true" /> Still there
        </button>
        <button type="button" className="chip inline-flex items-center gap-1.5" aria-pressed={voted === "gone"} onClick={() => send("gone")} disabled={vote.isPending}>
          <ThumbsDown className="h-4 w-4" aria-hidden="true" /> It's over
        </button>
        {vote.isSuccess && <span className="text-sm text-verified-300">Thanks!</span>}
        {vote.error && <span role="alert" className="text-sm text-danger-300">{vote.error.message}</span>}
      </div>
    </article>
  );
}

function ReportAlertPanel({ picked, atOwnLocation }: { picked: LatLng | null; atOwnLocation: boolean }) {
  const types = useAlertTypes();
  const report = useReportAlert();
  const [type, setType] = useState<AlertInput["alert_type"] | null>(null);

  const onSend = () => {
    if (type && picked) report.mutate({ alert_type: type, location: picked });
  };
  const error = report.error instanceof ApiError ? report.error : null;

  return (
    <section className="card space-y-3" aria-labelledby="report-alert-title">
      <h2 id="report-alert-title" className="flex items-center gap-2 text-lg font-semibold text-fg">
        <Megaphone className="h-5 w-5 text-brand-300" aria-hidden="true" /> Report what's happening
      </h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="What's happening?">
        {types.data?.map((t) => (
          <button
            key={t.code}
            type="button"
            className="chip"
            aria-pressed={type === t.code}
            onClick={() => setType(t.code as AlertInput["alert_type"])}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="flex items-center gap-2 text-sm text-fg-2">
        {picked ? (
          <>
            <MapPin className="h-4 w-4 text-danger-300" aria-hidden="true" />
            {atOwnLocation ? "At your current location, or tap the map to choose another spot." : "At the spot you tapped on the map."}
          </>
        ) : (
          <>
            <Crosshair className="h-4 w-4 text-fg-3" aria-hidden="true" /> Tap the map where it's happening.
          </>
        )}
      </p>
      {report.isSuccess && (
        <p role="status" className="flex items-center gap-2 text-sm text-verified-300">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {report.data.created
            ? "Thanks, your alert is on the map."
            : "Someone already reported this nearby. We counted your report as a confirmation."}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger-300">
          {error.status === 429 ? "You've sent several alerts recently. Please try again later." : error.message}
        </p>
      )}
      <button type="button" className="btn-primary" onClick={onSend} disabled={!type || !picked || report.isPending}>
        {report.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        Send alert
      </button>
      <p className="text-xs text-fg-3">
        No names, photos or comments are shared: only the type of event and a location rounded to about 200 m. For
        harassment or crime, use <Link to="/emergency" className="link">emergency numbers</Link>.
      </p>
    </section>
  );
}

function AlertTypeIcon({ alertType }: { alertType: string }) {
  const { Icon, bg } = alertStyle(alertType);
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-950" style={{ background: bg }}>
      <Icon className="h-4 w-4" aria-hidden="true" />
    </span>
  );
}
