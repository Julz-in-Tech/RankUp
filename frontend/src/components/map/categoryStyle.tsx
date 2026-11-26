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
  /** Marker background. Each pairs with a sand or dark icon colour for contrast. */
  bg: string;
  fg: string;
}

// Keyed by the backend's `icon_key`. Unknown keys fall back to a plain pin.
const STYLES: Record<string, CategoryStyle> = {
  // Aubergine & Sand: taxis in warm clay and sand, buses in olive, trains in violet and slate.
  taxi_rank: { Icon: CarTaxiFront, bg: "#C98C62", fg: "#1C1218" },
  taxi_stop: { Icon: Signpost, bg: "#E0B48F", fg: "#1C1218" },
  metered_taxi: { Icon: Car, bg: "#A7708F", fg: "#1C1218" },
  ehailing_pickup_point: { Icon: Smartphone, bg: "#6F475E", fg: "#ECE4DA" },
  bus_station: { Icon: BusFront, bg: "#8F8A5C", fg: "#1C1218" },
  bus_stop: { Icon: Bus, bg: "#B8B48C", fg: "#1C1218" },
  gautrain_station: { Icon: TrainFront, bg: "#7A6A8F", fg: "#ECE4DA" },
  gautrain_bus_stop: { Icon: Bus, bg: "#9C92B0", fg: "#1C1218" },
  rail_station: { Icon: TrainFrontTunnel, bg: "#5E6B73", fg: "#ECE4DA" },
  long_distance_bus_terminal: { Icon: Luggage, bg: "#8A3F4A", fg: "#ECE4DA" },
};

const FALLBACK: CategoryStyle = { Icon: MapPin, bg: "#5F5660", fg: "#ECE4DA" };

export function categoryStyle(iconKey: string): CategoryStyle {
  return STYLES[iconKey] ?? FALLBACK;
}

export function CategoryIcon({ iconKey, size = "md" }: { iconKey: string; size?: "sm" | "md" }) {
  const { Icon, bg, fg } = categoryStyle(iconKey);
  const box = size === "sm" ? "h-7 w-7" : "h-10 w-10";
  const icon = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-btn ring-1 ring-inset ring-line ${box}`}
      style={{ backgroundColor: bg, color: fg }}
      aria-hidden="true"
    >
      <Icon className={icon} />
    </span>
  );
}
