/**
 * E-hailing pickup information (docs/features/06-ehailing-pickup-info.md).
 * Each notice says plainly what KIND of information it is (official restriction
 * vs. a reported issue), where it came from and how old it is.
 */
import { AlertTriangle, BadgeCheck, CircleHelp, Clock, ExternalLink, Flag, Landmark, MapPin, Navigation } from "lucide-react";
import { useState, type ComponentType } from "react";
import { Link } from "react-router-dom";

import { useOrigin } from "../../app/OriginContext";
import { useEhailingServices, usePickupNotices } from "../../api/queries";
import type { PickupNotice } from "../../api/types";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "../../components/ui/States";
import { formatDate, formatDistance } from "../../lib/format";
import { LocationPicker } from "../nearby/LocationPicker";
import { reportLink } from "../reports/reportLink";

const TYPE_STYLE: Record<string, { Icon: ComponentType<{ className?: string }>; classes: string }> = {
  official_restriction: { Icon: Landmark, classes: "bg-danger-400/15 text-danger-300 ring-danger-300/30" },
  verified_access_rule: { Icon: BadgeCheck, classes: "bg-verified-400/10 text-verified-300 ring-verified-300/25" },
  temporary_disruption: { Icon: Clock, classes: "bg-caution-400/10 text-caution-300 ring-caution-300/25" },
  reported_dispute: { Icon: AlertTriangle, classes: "bg-caution-400/10 text-caution-300 ring-caution-300/25" },
  unverified_report: { Icon: CircleHelp, classes: "bg-white/10 text-fg-2 ring-line" },
};

/** Icon + the exact badge wording from the backend, so meaning never depends on colour. */
export function NoticeTypeBadge({ notice }: { notice: PickupNotice }) {
  const { Icon, classes } = TYPE_STYLE[notice.notice_type] ?? TYPE_STYLE.unverified_report!;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${classes}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {notice.notice_type_label}
    </span>
  );
}

export function PickupInfoPage() {
  const { origin } = useOrigin();
  const [service, setService] = useState("");
  const services = useEhailingServices();
  const notices = usePickupNotices(origin?.coords ?? null, service);

  return (
    <>
      <PageHeader
        title="E-hailing pickup information"
        intro="Places where Uber, Bolt and other e-hailing drivers may not be able to pick you up, and where to meet them instead."
      />
      <div className="space-y-6">
        <section className="card space-y-4">
          <LocationPicker />
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by service">
            <span className="text-sm text-fg-2">Service:</span>
            <button type="button" className="chip" aria-pressed={service === ""} onClick={() => setService("")}>
              All
            </button>
            {services.data?.map((s) => (
              <button
                key={s.code}
                type="button"
                className="chip"
                aria-pressed={service === s.code}
                onClick={() => setService(s.code)}
              >
                {s.name}
              </button>
            ))}
          </div>
        </section>

        {notices.isPending ? (
          <LoadingState label="Loading pickup information…" />
        ) : notices.error ? (
          <ErrorState message={notices.error.message} onRetry={() => void notices.refetch()} />
        ) : notices.data.length === 0 ? (
          <EmptyState title={origin ? "No pickup notices near here." : "No pickup notices yet."}>
            That doesn't guarantee pickup is easy everywhere. If a driver can't reach you, move to a safe, public spot
            nearby and message them.
          </EmptyState>
        ) : (
          <ul className="space-y-3" aria-label="Pickup notices">
            {notices.data.map((notice) => (
              <li key={notice.id}>
                <NoticeCard notice={notice} />
              </li>
            ))}
          </ul>
        )}

        <p className="text-sm text-fg-3">
          A notice is only called an <strong className="text-fg-2">official restriction</strong> when it comes from an
          authority or the operator. News reports and passenger reports are labelled as such.
        </p>
      </div>
    </>
  );
}

function NoticeCard({ notice }: { notice: PickupNotice }) {
  const { verification } = notice;
  return (
    <article className="card space-y-3" aria-labelledby={`notice-${notice.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <NoticeTypeBadge notice={notice} />
        {notice.distance_m !== null && <span className="text-sm text-fg-2">{formatDistance(notice.distance_m)} away</span>}
      </div>
      <h3 id={`notice-${notice.id}`} className="text-lg font-semibold text-fg">
        {notice.title}
      </h3>
      {notice.place && (
        <p className="flex items-center gap-1.5 text-sm text-fg-2">
          <MapPin className="h-4 w-4 text-brand-300" aria-hidden="true" />
          <Link to={`/places/${notice.place.id}`} className="link">
            {notice.place.name}
          </Link>
        </p>
      )}
      <p className="text-fg">{notice.description}</p>

      {notice.alternative_pickup && (
        <p className="flex items-start gap-2 rounded-btn border border-verified-300/25 bg-verified-400/10 px-3 py-2 text-sm text-fg">
          <Navigation className="mt-0.5 h-4 w-4 shrink-0 text-verified-300" aria-hidden="true" />
          <span>
            <strong>If pickup is difficult here:</strong> consider meeting your driver at {notice.alternative_pickup}.
          </span>
        </p>
      )}

      <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-fg-3">Services</dt>
        <dd className="text-fg">
          {notice.services.length ? notice.services.map((s) => s.name).join(", ") : "All e-hailing services"}
        </dd>
        <dt className="text-fg-3">Reported</dt>
        <dd className="text-fg">{formatDate(notice.reported_at)}</dd>
        <dt className="text-fg-3">Last checked</dt>
        <dd className="text-fg">
          {verification.last_verified_at ? formatDate(verification.last_verified_at) : `Not yet checked (${verification.status_label.toLowerCase()})`}
        </dd>
        {notice.expires_at && (
          <>
            <dt className="text-fg-3">Until</dt>
            <dd className="text-fg">{formatDate(notice.expires_at)}</dd>
          </>
        )}
        <dt className="text-fg-3">Source</dt>
        <dd className="text-fg">
          {verification.source.url ? (
            <a href={verification.source.url} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1">
              {verification.source.name}
              <ExternalLink className="h-3.5 w-3.5" aria-label="(opens in a new tab)" />
            </a>
          ) : (
            verification.source.name
          )}
        </dd>
      </dl>

      <Link to={reportLink({ type: "other", targetType: "pickup_notice", targetId: notice.id })} className="btn-ghost">
        <Flag className="h-4 w-4" aria-hidden="true" /> Is this wrong?
      </Link>
    </article>
  );
}
