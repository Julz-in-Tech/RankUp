/**
 * One icon and colour per live-alert type (features/17), shared by the home map,
 * the Live Alerts map and the alert list, so a strike looks the same everywhere.
 * The words always come from the backend's label; the icon only helps scanning.
 */
import {
  Ban,
  CarFront,
  CarTaxiFront,
  Construction,
  Hourglass,
  Megaphone,
  ShieldAlert,
  Siren,
  TrafficCone,
  TriangleAlert,
  Waves,
  type LucideIcon,
} from "lucide-react";

export interface AlertStyle {
  Icon: LucideIcon;
  /** Marker fill on the map; the icon is drawn on top in a contrasting colour. */
  bg: string;
}

const CAUTION = "#F2C46D"; // disruptions
const DANGER = "#F08A82"; // personal safety
const NEUTRAL = "#C9D0DE"; // traffic and waiting

const STYLES: Record<string, AlertStyle> = {
  taxi_strike: { Icon: Ban, bg: CAUTION },
  protest: { Icon: Megaphone, bg: CAUTION },
  road_closed: { Icon: Construction, bg: CAUTION },
  rank_closed: { Icon: CarTaxiFront, bg: CAUTION },
  no_taxis: { Icon: Hourglass, bg: NEUTRAL },
  crash: { Icon: CarFront, bg: DANGER },
  flooding: { Icon: Waves, bg: CAUTION },
  police: { Icon: Siren, bg: NEUTRAL },
  unsafe: { Icon: ShieldAlert, bg: DANGER },
  heavy_traffic: { Icon: TrafficCone, bg: NEUTRAL },
};

const FALLBACK: AlertStyle = { Icon: TriangleAlert, bg: CAUTION };

export function alertStyle(alertType: string): AlertStyle {
  return STYLES[alertType] ?? FALLBACK;
}
