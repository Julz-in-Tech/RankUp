import {
  CarTaxiFront,
  CircleHelp,
  Hand,
  Home,
  MapPinned,
  Route,
  Shield,
  Smartphone,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  short: string;
  Icon: LucideIcon;
}

/** Main navigation, in the order from the product brief. */
export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Home", short: "Home", Icon: Home },
  { to: "/nearby", label: "Nearby Transport", short: "Nearby", Icon: MapPinned },
  { to: "/ranks", label: "Find a Taxi Rank", short: "Ranks", Icon: CarTaxiFront },
  { to: "/routes", label: "Taxi Routes", short: "Routes", Icon: Route },
  { to: "/signals", label: "Hand Signal Guide", short: "Stop a Taxi", Icon: Hand },
  { to: "/safety", label: "Transport Safety", short: "Safety", Icon: Shield },
  { to: "/e-hailing", label: "E-hailing Information", short: "E-hailing", Icon: Smartphone },
  { to: "/help", label: "Help & FAQ", short: "Help", Icon: CircleHelp },
  { to: "/account", label: "My Account", short: "Account", Icon: UserRound },
];

/** The four most important on the mobile bottom bar; the rest live under "More". */
export const BOTTOM_NAV = ["/", "/nearby", "/ranks", "/signals"];
