import {
  Bus,
  BusFront,
  Car,
  CarTaxiFront,
  Luggage,
  MapPin,
  Signpost,
  Smartphone,
  TrainFront,
  TrainFrontTunnel,
  type LucideIcon,
} from "lucide-react";

export interface CategoryStyle {
  Icon: LucideIcon;
  /** Marker background. Each pairs with white or dark icon colour for contrast. */
  bg: string;
  fg: string;
}

// Keyed by the backend's `icon_key`. Unknown keys fall back to a plain pin.
const STYLES: Record<string, CategoryStyle> = {
  taxi_rank: { Icon: CarTaxiFront, bg: "#F59E0B", fg: "#0F172A" },
  taxi_stop: { Icon: Signpost, bg: "#FCD34D", fg: "#0F172A" },
  metered_taxi: { Icon: Car, bg: "#6D28D9", fg: "#FFFFFF" },
  ehailing_pickup_point: { Icon: Smartphone, bg: "#0F172A", fg: "#FFFFFF" },
  bus_station: { Icon: BusFront, bg: "#047857", fg: "#FFFFFF" },
  bus_stop: { Icon: Bus, bg: "#059669", fg: "#FFFFFF" },
  gautrain_station: { Icon: TrainFront, bg: "#1E3A8A", fg: "#FFFFFF" },
  gautrain_bus_stop: { Icon: Bus, bg: "#2748B5", fg: "#FFFFFF" },
  rail_station: { Icon: TrainFrontTunnel, bg: "#0369A1", fg: "#FFFFFF" },
  long_distance_bus_terminal: { Icon: Luggage, bg: "#9D174D", fg: "#FFFFFF" },
};

const FALLBACK: CategoryStyle = { Icon: MapPin, bg: "#475569", fg: "#FFFFFF" };

export function categoryStyle(iconKey: string): CategoryStyle {
  return STYLES[iconKey] ?? FALLBACK;
}

export function CategoryIcon({ iconKey, size = "md" }: { iconKey: string; size?: "sm" | "md" }) {
  const { Icon, bg, fg } = categoryStyle(iconKey);
  const box = size === "sm" ? "h-7 w-7" : "h-10 w-10";
  const icon = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-white/15 ${box}`}
      style={{ backgroundColor: bg, color: fg }}
      aria-hidden="true"
    >
      <Icon className={icon} />
    </span>
  );
}
