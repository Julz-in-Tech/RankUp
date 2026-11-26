import {
  CarTaxiFront,
  CircleHelp,
  Footprints,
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

/** The four most important on the mobile bottom bar; the rest live under "More". */
export const BOTTOM_NAV = ["/", "/nearby", "/ranks", "/signals"];
/** On the home map the bottom bar IS the options row, so "Home" gives way to more destinations. */
export const HOME_BOTTOM_NAV = ["/ranks", "/nearby", "/walk-trail", "/alerts"];
