import { Loader2, MapPin } from "lucide-react";

import { useAddress } from "../../api/queries";
import type { LatLng } from "../../api/types";

/**
 * "Near Von Weilligh Street, Newtown, Johannesburg": the street address for a
 * point, so people can check the app has really found where they are.
 */
export function AddressLine({ point, prefix = "Near", className = "" }: { point: LatLng; prefix?: string; className?: string }) {
  const { data, isPending, isError } = useAddress(point);

  return (
    <p className={`flex items-start gap-1.5 text-sm ${className}`} aria-live="polite">
      {isPending ? (
        <>
          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-fg-3" aria-hidden="true" />
          <span className="text-fg-3">Finding the address…</span>
        </>
      ) : isError ? (
        <>
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-fg-3" aria-hidden="true" />
          <span className="text-fg-3">Address not available right now</span>
        </>
      ) : (
        <>
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
          <span className="text-fg">
            {prefix} <strong className="font-semibold">{data.label}</strong>
          </span>
        </>
      )}
    </p>
  );
}
