import type { RouteObject } from "react-router-dom";

import { HomePage } from "../features/home/HomePage";
import {
  AccountPage,
  EhailingPage,
  NotFoundPage,
  RoutesPage,
  SafetyPage,
  SignalGuidePage,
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
      { path: "safety", element: <SafetyPage /> },
      { path: "e-hailing", element: <EhailingPage /> },
      { path: "account", element: <AccountPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
