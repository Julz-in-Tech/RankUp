import { AlertTriangle, BadgeCheck, CircleHelp, FlaskConical, Landmark, Map, Users } from "lucide-react";
import type { ComponentType } from "react";

import type { Verification } from "../../api/types";
import { formatDate } from "../../lib/format";

type Tone = "verified" | "caution" | "neutral";

const STATUS: Record<string, { tone: Tone; Icon: ComponentType<{ className?: string }> }> = {
  official: { tone: "verified", Icon: Landmark },
  verified: { tone: "verified", Icon: BadgeCheck },
  source_imported: { tone: "neutral", Icon: Map },
  community_reported: { tone: "caution", Icon: Users },
  unverified: { tone: "caution", Icon: CircleHelp },
  outdated: { tone: "caution", Icon: AlertTriangle },
};

const TONE_CLASSES: Record<Tone, string> = {
  verified: "bg-verified-50 text-verified-700 ring-verified-700/20",
  caution: "bg-caution-50 text-caution-700 ring-caution-700/20",
  neutral: "bg-slate-100 text-slate-700 ring-slate-500/20",
};

/** Icon + words + colour, so meaning never depends on colour alone. */
export function VerificationBadge({ verification }: { verification: Verification }) {
  const { tone, Icon } = STATUS[verification.status] ?? STATUS.unverified!;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_CLASSES[tone]}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {verification.status_label}
    </span>
  );
}

export function TestDataBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-accent-700 ring-1 ring-inset ring-accent-700/30"
      title="Fake data for development. This place does not exist."
    >
      <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
      Test data
    </span>
  );
}

export function VerificationDetails({ verification }: { verification: Verification }) {
  return (
    <div className="space-y-2 text-sm text-slate-700">
      <div className="flex flex-wrap items-center gap-2">
        <VerificationBadge verification={verification} />
        {verification.is_dev_fixture && <TestDataBadge />}
      </div>
      <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1">
        <dt className="text-slate-500">Source</dt>
        <dd>{verification.source.name}</dd>
        <dt className="text-slate-500">Last checked</dt>
        <dd>{verification.last_verified_at ? formatDate(verification.last_verified_at) : "Not yet checked"}</dd>
      </dl>
      {verification.is_stale && verification.last_verified_at && (
        <p className="flex items-center gap-1.5 text-caution-700">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          This information may be out of date.
        </p>
      )}
    </div>
  );
}
