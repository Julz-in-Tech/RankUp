import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import type { LatLng } from "../api/types";

/**
 * The starting point the user chose ("my location" or a searched area), shared
 * between Home, Nearby and Ranks. Kept in memory only: never in the URL,
 * never in storage, gone when the tab closes.
 */
export interface Origin {
  coords: LatLng;
  label: string;
  kind: "device" | "area";
}

interface OriginContextValue {
  origin: Origin | null;
  setOrigin: (origin: Origin | null) => void;
}

const OriginContext = createContext<OriginContextValue | null>(null);

export function OriginProvider({ children }: { children: ReactNode }) {
  const [origin, setOrigin] = useState<Origin | null>(null);
  const value = useMemo(() => ({ origin, setOrigin }), [origin]);
  return <OriginContext.Provider value={value}>{children}</OriginContext.Provider>;
}

export function useOrigin(): OriginContextValue {
  const value = useContext(OriginContext);
  if (!value) throw new Error("useOrigin must be used inside <OriginProvider>");
  return value;
}
