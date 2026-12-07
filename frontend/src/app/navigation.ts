import {
  CarTaxiFront,
  CircleHelp,
  Footprints,
  Grip,
  Hand,
  Home,
  MapPinned,
  Route,
  Shield,
  Siren,
  Smartphone,
  TriangleAlert,
  ShieldCheck,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  short: string;
  Icon: LucideIcon;
}

/** Every page in the main navigation (UI Design System, section 5). */
export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Home", short: "Home", Icon: Home },
  { to: "/nearby", label: "Nearby Transport", short: "Nearby", Icon: MapPinned },
  { to: "/ranks", label: "Taxi Ranks", short: "Ranks", Icon: CarTaxiFront },
  { to: "/routes", label: "Taxi Routes", short: "Routes", Icon: Route },
  { to: "/signals", label: "Stop a Taxi", short: "Stop a Taxi", Icon: Hand },
  { to: "/fares", label: "Fares", short: "Fares", Icon: Wallet },
  { to: "/walk-trail", label: "Walk Trail", short: "Walk Trail", Icon: Footprints },
  { to: "/e-hailing", label: "E-hailing", short: "E-hailing", Icon: Smartphone },
  { to: "/help", label: "Help & FAQ", short: "Help", Icon: CircleHelp },
  { to: "/safety", label: "Safety Centre", short: "Safety", Icon: Shield },
  { to: "/alerts", label: "Live Alerts", short: "Alerts", Icon: TriangleAlert },
  { to: "/emergency", label: "Emergency Information", short: "Emergency", Icon: Siren },
  { to: "/account", label: "My Account", short: "Account", Icon: UserRound },
];

/** Sections of the desktop sidebar. "My Account" sits on its own at the bottom. */
export const NAV_GROUPS: { title: string; paths: string[] }[] = [
  { title: "Get around", paths: ["/", "/nearby", "/ranks", "/routes"] },
  { title: "Guides", paths: ["/signals", "/fares", "/walk-trail", "/e-hailing", "/help"] },
  { title: "Stay safe", paths: ["/safety", "/alerts", "/emergency"] },
];
export const ACCOUNT_PATH = "/account";

/** Shown in the menu only to moderators and admins (the backend checks again). */
export const ADMIN_ITEM: NavItem = { to: "/admin", label: "Moderation", short: "Moderation", Icon: ShieldCheck };

/** "Services": one grid of every feature (the phone's bottom bar keeps just four tabs). */
export const SERVICES_ITEM: NavItem = { to: "/services", label: "Services", short: "Services", Icon: Grip };

/** The tiles on the Services page: everything except the bottom-bar tabs and Emergency (always in the header). */
export const SERVICE_ITEMS: NavItem[] = NAV_ITEMS.filter((item) => !["/", "/alerts", "/account", "/emergency"].includes(item.to));

/** The phone's bottom bar: four tabs, the same on every page (owner's request, 2026-12-07). */
export const BOTTOM_NAV = ["/", "/services", "/alerts", "/account"];
export const HOME_BOTTOM_NAV = BOTTOM_NAV;
