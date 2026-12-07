import {
  Bus,
  BusFront,
  Car,
  Luggage,
  MapPin,
  Signpost,
  Smartphone,
  TrainFront,
  TrainFrontTunnel,
  Van,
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
  // Navy, white and pink (D23): taxi ranks are the one pink pin, with a minibus; the rest navy or grey.
  taxi_rank: { Icon: Van, bg: "#E5487F", fg: "#FFFFFF" },
  taxi_stop: { Icon: Signpost, bg: "#F6B3CB", fg: "#14213D" },
  metered_taxi: { Icon: Car, bg: "#3A4F7E", fg: "#FFFFFF" },
  ehailing_pickup_point: { Icon: Smartphone, bg: "#14213D", fg: "#FFFFFF" },
  bus_station: { Icon: BusFront, bg: "#4A5570", fg: "#FFFFFF" },
  bus_stop: { Icon: Bus, bg: "#C9D0DE", fg: "#14213D" },
  gautrain_station: { Icon: TrainFront, bg: "#24365F", fg: "#FFFFFF" },
  gautrain_bus_stop: { Icon: Bus, bg: "#A9B3C9", fg: "#14213D" },
  rail_station: { Icon: TrainFrontTunnel, bg: "#677189", fg: "#FFFFFF" },
  long_distance_bus_terminal: { Icon: Luggage, bg: "#2E3750", fg: "#FFFFFF" },
};

const FALLBACK: CategoryStyle = { Icon: MapPin, bg: "#8A93AB", fg: "#FFFFFF" };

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
