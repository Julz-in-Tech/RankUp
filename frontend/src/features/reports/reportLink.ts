import type { ReportInput } from "../../api/types";

export type ReportType = ReportInput["report_type"];
export type ReportTargetType = NonNullable<ReportInput["target_type"]>;

/** A link to the report form with the type and the thing being reported filled in. */
export function reportLink({
  type,
  targetType,
  targetId,
}: {
  type?: ReportType;
  targetType?: ReportTargetType;
  targetId?: string;
}): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (targetType && targetId) {
    params.set("target_type", targetType);
    params.set("target_id", targetId);
  }
  const query = params.toString();
  return `/report${query ? `?${query}` : ""}`;
}
