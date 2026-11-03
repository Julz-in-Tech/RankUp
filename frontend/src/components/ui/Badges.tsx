import { AlertTriangle, BadgeCheck, CircleHelp, FlaskConical, Landmark, Map, MapPinOff, Users } from "lucide-react";
import type { ComponentType } from "react";

import type { Verification } from "../../api/types";
import { formatDate } from "../../lib/format";

type Tone = "verified" | "caution" | "neutral";

const STATUS: Record<string, { tone: Tone; Icon: ComponentType<{ className?: string }> }> = {
  official: { tone: "verified", Icon: Landmark },
  verified: { tone: "verified", Icon: BadgeCheck },
  // Pending verification, so it uses the warning colour: never mistaken for verified.
  source_imported: { tone: "caution", Icon: Map },
  community_reported: { tone: "caution", Icon: Users },
  unverified: { tone: "caution", Icon: CircleHelp },
  outdated: { tone: "caution", Icon: AlertTriangle },
};

const TONE_CLASSES: Record<Tone, string> = {
  verified: "bg-verified-400/10 text-verified-300 ring-verified-300/25",
  caution: "bg-caution-400/10 text-caution-300 ring-caution-300/25",
  neutral: "bg-white/10 text-fg-2 ring-line",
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

/** A real place whose position hasn't been mapped yet (no pin, no directions). */
export function UnmappedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium text-fg-2 ring-1 ring-inset ring-line">
      <MapPinOff className="h-3.5 w-3.5" aria-hidden="true" />
      Location not mapped
    </span>
  );
}

export function TestDataBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-accent-400/15 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-accent-300 ring-1 ring-inset ring-accent-300/30"
      title="Fake data for development. This place does not exist."
    >
      <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
      Test data
    </span>
  );
}

export function VerificationDetails({ verification }: { verification: Verification }) {
  return (
    <div className="space-y-2 text-sm text-fg">
      <div className="flex flex-wrap items-center gap-2">
        <VerificationBadge verification={verification} />
        {verification.is_dev_fixture && <TestDataBadge />}
      </div>
      <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1">
        <dt className="text-fg-3">Source</dt>
        <dd>{verification.source.name}</dd>
        <dt className="text-fg-3">Last checked</dt>
        <dd>{verification.last_verified_at ? formatDate(verification.last_verified_at) : "Not yet checked"}</dd>
      </dl>
      {verification.is_stale && verification.last_verified_at && (
        <p className="flex items-center gap-1.5 text-caution-300">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          This information may be out of date.
        </p>
      )}
    </div>
  );
}
