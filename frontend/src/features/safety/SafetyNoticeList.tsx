/** Current moderated safety notices (features/07). Severity is shown in words, not only colour. */
import { Info, ShieldAlert, TriangleAlert } from "lucide-react";
import type { ComponentType } from "react";

import { useOrigin } from "../../app/OriginContext";
import { useSafetyNotices } from "../../api/queries";
import { VerificationDetails } from "../../components/ui/Badges";
import { ErrorState, LoadingState } from "../../components/ui/States";
import { formatDate } from "../../lib/format";

const SEVERITY: Record<string, { Icon: ComponentType<{ className?: string }>; classes: string }> = {
  warning: { Icon: ShieldAlert, classes: "bg-danger-400/15 text-danger-300 ring-danger-300/30" },
  caution: { Icon: TriangleAlert, classes: "bg-caution-400/10 text-caution-300 ring-caution-300/25" },
  info: { Icon: Info, classes: "bg-white/10 text-fg-2 ring-line" },
};

export function SafetyNoticeList() {
  const { origin } = useOrigin();
  const notices = useSafetyNotices(origin?.coords ?? null);

  return (
    <section className="space-y-3" aria-labelledby="safety-notices-title">
      <h2 id="safety-notices-title" className="text-lg font-semibold text-fg">
        Safety notices{origin ? ` near ${origin.label}` : ""}
      </h2>
      {notices.isPending ? (
        <LoadingState label="Loading safety notices…" />
      ) : notices.error ? (
        <ErrorState message={notices.error.message} onRetry={() => void notices.refetch()} />
      ) : notices.data.length === 0 ? (
        <p className="card text-fg-2">There are no current safety notices. Our team publishes them after checking them.</p>
      ) : (
        <ul className="space-y-3">
          {notices.data.map((notice) => {
            const { Icon, classes } = SEVERITY[notice.severity ?? "info"] ?? SEVERITY.info!;
            return (
              <li key={notice.id}>
                <article className="card space-y-2" aria-labelledby={`safety-${notice.id}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${classes}`}>
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {notice.severity_label}
                    </span>
                    <span className="text-sm text-fg-2">{notice.notice_type_label}</span>
                    {notice.area && <span className="text-sm text-fg-2">· {notice.area}</span>}
                  </div>
                  <h3 id={`safety-${notice.id}`} className="text-lg font-semibold text-fg">
                    {notice.title}
                  </h3>
                  <p className="text-fg">{notice.body}</p>
                  <p className="text-sm text-fg-2">
                    From {formatDate(notice.valid_from)}
                    {notice.valid_until ? ` until ${formatDate(notice.valid_until)}` : ""}
                  </p>
                  <VerificationDetails verification={notice.verification} />
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
