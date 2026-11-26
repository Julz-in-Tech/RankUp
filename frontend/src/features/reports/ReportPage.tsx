/**
 * Report a problem (docs/features/08-reports-moderation.md).
 * Reports are private and go to moderators. They are never published as fact.
 */
import { CheckCircle2, Crosshair, Loader2, Lock, MapPin, Send, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { ApiError } from "../../api/client";
import { useSession } from "../../api/auth";
import { useSubmitReport } from "../../api/queries";
import type { LatLng } from "../../api/types";
import { PageHeader } from "../../components/ui/States";
import { GEOLOCATION_MESSAGES, useGeolocation } from "../../hooks/useGeolocation";
import type { ReportTargetType, ReportType } from "./reportLink";

/** In the order passengers are most likely to need them. */
const TYPES: { value: ReportType; label: string; needsAccount: boolean }[] = [
  { value: "wrong_rank_info", label: "Wrong taxi rank information", needsAccount: false },
  { value: "wrong_route_info", label: "Wrong or missing route information", needsAccount: false },
  { value: "wrong_signal_info", label: "Wrong hand-signal information", needsAccount: false },
  { value: "pickup_dispute", label: "E-hailing pickup problem", needsAccount: true },
  { value: "unsafe_location", label: "Unsafe location", needsAccount: true },
  { value: "suspicious_activity", label: "Suspicious activity", needsAccount: true },
  { value: "harassment", label: "Harassment", needsAccount: true },
  { value: "other", label: "Something else", needsAccount: true },
];
const TARGETS: ReportTargetType[] = ["place", "route", "pickup_notice", "safety_notice", "alert"];
const TARGET_WORDS: Record<ReportTargetType, string> = {
  place: "a place",
  route: "a taxi route",
  pickup_notice: "an e-hailing pickup notice",
  safety_notice: "a safety notice",
  alert: "a live alert",
};
const MIN = 10;
const MAX = 2000;

function isReportType(value: string | null): value is ReportType {
  return TYPES.some((t) => t.value === value);
}

export function ReportPage() {
  const [params] = useSearchParams();
  const initialType = params.get("type");
  const targetTypeParam = params.get("target_type");
  const targetType = TARGETS.find((t) => t === targetTypeParam);
  const targetId = targetType ? params.get("target_id") : null;

  const [type, setType] = useState<ReportType>(isReportType(initialType) ? initialType : "wrong_rank_info");
  const [description, setDescription] = useState("");
  const { state: geo, request } = useGeolocation();
  // The location is only ever the one the user asked to add, and they can remove it again.
  const [removed, setRemoved] = useState(false);
  const location: LatLng | null = geo.status === "success" && !removed ? geo.coords : null;
  const requestLocation = () => {
    setRemoved(false);
    request();
  };
  const submit = useSubmitReport();
  const session = useSession();
  const user = session.data ?? null;
  const typeNeedsAccount = TYPES.find((t) => t.value === type)?.needsAccount ?? true;
  // Safety reports need a signed-in account with a confirmed email (D8); the server checks this too.
  const needsAccount = typeNeedsAccount && !(user && user.email_verified);


  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit.mutate({
      report_type: type,
      description: description.trim(),
      ...(targetType && targetId ? { target_type: targetType, target_id: targetId } : {}),
      ...(location ? { location } : {}),
    });
  };

  if (submit.isSuccess) {
    return (
      <section className="card mx-auto max-w-2xl space-y-3 text-center" role="status">
        <CheckCircle2 className="mx-auto h-10 w-10 text-verified-300" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-fg">Thank you. Your report was sent.</h1>
        <p className="text-fg-2">
          Our team will review it. It will not be published with your name, and it won't appear in the app as a fact.
        </p>
        <Link to="/" className="btn-primary">
          Back to home
        </Link>
      </section>
    );
  }

  const error = submit.error instanceof ApiError ? submit.error : null;
  const fieldError = error?.fieldErrors.description?.[0] ?? error?.fieldErrors.non_field_errors?.[0];

  return (
    <>
      <PageHeader title="Report a problem" intro="Tell us when something in RankUp is wrong, or about a safety concern." />
      <form onSubmit={onSubmit} className="card mx-auto max-w-2xl space-y-5" noValidate>
        {targetType && targetId && (
          <p className="rounded-btn bg-white/10 px-3 py-2 text-sm text-fg">You're reporting {TARGET_WORDS[targetType]}.</p>
        )}

        <div className="space-y-1.5">
          <label htmlFor="report-type" className="text-sm font-semibold text-fg">
            What's the problem?
          </label>
          <select
            id="report-type"
            className="input w-full"
            value={type}
            onChange={(e) => setType(e.target.value as ReportType)}
          >
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
                {t.needsAccount && !user ? " (needs an account)" : ""}
              </option>
            ))}
          </select>
          {needsAccount && (
            <p className="flex items-start gap-2 text-sm text-caution-300">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {user ? (
                  <>Confirm your email address first (we emailed you a link), so our team can follow up. </>
                ) : (
                  <>
                    To reduce false accusations, safety reports need an account so our team can follow up.{" "}
                    <Link to="/account" className="link">Sign in or create an account</Link>.{" "}
                  </>
                )}
                If you're in danger now, <Link to="/emergency" className="link">see emergency numbers</Link>. For a strike, police, a closed road or rank, use <Link to="/alerts" className="link">Live alerts</Link>.
              </span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="report-description" className="text-sm font-semibold text-fg">
            Describe it
          </label>
          <textarea
            id="report-description"
            className="input min-h-32 w-full"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={MAX}
            aria-describedby="report-description-help"
            placeholder="e.g. The rank has moved to the other side of the road."
          />
          <p id="report-description-help" className="text-xs text-fg-3">
            {description.trim().length}/{MAX} characters (at least {MIN}). Please don't include names or phone numbers.
          </p>
        </div>

        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-fg">Location (optional)</p>
          {location ? (
            <p className="flex items-center gap-2 text-sm text-fg">
              <MapPin className="h-4 w-4 text-brand-300" aria-hidden="true" /> Your current location will be sent (only
              our team sees it).
              <button
                type="button"
                className="rounded-full p-1 text-fg-3 hover:bg-white/10"
                aria-label="Remove location"
                onClick={() => setRemoved(true)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </p>
          ) : (
            <button type="button" className="btn-secondary" onClick={requestLocation} disabled={geo.status === "locating"}>
              {geo.status === "locating" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Crosshair className="h-4 w-4" aria-hidden="true" />
              )}
              Add my location
            </button>
          )}
          {(geo.status === "denied" || geo.status === "unavailable" || geo.status === "unsupported") && (
            <p className="text-sm text-fg-2">{GEOLOCATION_MESSAGES[geo.status]}</p>
          )}
        </div>

        <p className="flex items-start gap-2 rounded-btn border border-line bg-white/[0.04] px-3 py-2 text-sm text-fg-2">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-fg-3" aria-hidden="true" />
          Your report is private. Our team will review it. It will not be published with your name.
        </p>

        {error && (
          <p role="alert" className="rounded-btn border border-danger-400/30 bg-danger-400/10 px-3 py-2 text-sm text-danger-300">
            {error.status === 401 || error.status === 403
              ? error.message
              : error.status === 429
                ? "You've sent several reports today. Please try again tomorrow."
                : (fieldError ?? error.message)}
          </p>
        )}

        <button
          type="submit"
          className="btn-primary"
          disabled={needsAccount || description.trim().length < MIN || submit.isPending}
        >
          {submit.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
          Send report
        </button>
      </form>
    </>
  );
}
