import type { RouteObject } from "react-router-dom";

import { HelpPage } from "../features/help/HelpPage";
import { HomePage } from "../features/home/HomePage";
import {
  AccountPage,
  EhailingPage,
  EmergencyPage,
  FaresPage,
  NotFoundPage,
  RoutesPage,
  SafetyPage,
  SignalGuidePage,
  WalkTrailPage,
} from "../features/info/InfoPages";
import { NearbyPage } from "../features/nearby/NearbyPage";
import { PlaceDetailPage } from "../features/places/PlaceDetailPage";
import { RankFinderPage } from "../features/ranks/RankFinderPage";
import { AppShell } from "./AppShell";

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "nearby", element: <NearbyPage /> },
      { path: "ranks", element: <RankFinderPage /> },
      { path: "places/:placeId", element: <PlaceDetailPage /> },
      { path: "routes", element: <RoutesPage /> },
      { path: "signals", element: <SignalGuidePage /> },
      { path: "fares", element: <FaresPage /> },
      { path: "walk-trail", element: <WalkTrailPage /> },
      { path: "safety", element: <SafetyPage /> },
      { path: "emergency", element: <EmergencyPage /> },
      { path: "e-hailing", element: <EhailingPage /> },
      { path: "help", element: <HelpPage /> },
      { path: "account", element: <AccountPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
