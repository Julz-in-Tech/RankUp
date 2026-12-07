import type { RouteObject } from "react-router-dom";

import { HelpPage } from "../features/help/HelpPage";
import { HomePage } from "../features/home/HomePage";
import { AccountPage } from "../features/account/AccountPage";
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from "../features/account/EmailLinkPages";
import { AdminPage } from "../features/admin/AdminPage";
import { AlertsPage } from "../features/alerts/AlertsPage";
import { PickupInfoPage } from "../features/ehailing/PickupInfoPage";
import { FaresPage } from "../features/fares/FaresPage";
import {
  EmergencyPage,
  NotFoundPage,
  SafetyPage,
  SignalGuidePage,
} from "../features/info/InfoPages";
import { NearbyPage } from "../features/nearby/NearbyPage";
import { PlaceDetailPage } from "../features/places/PlaceDetailPage";
import { RankFinderPage } from "../features/ranks/RankFinderPage";
import { ReportPage } from "../features/reports/ReportPage";
import { RouteFinderPage } from "../features/routes/RouteFinderPage";
import { ServicesPage } from "../features/services/ServicesPage";
import { WalkTrailPage } from "../features/walk/WalkTrailPage";
import { AppShell } from "./AppShell";

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "services", element: <ServicesPage /> },
      { path: "nearby", element: <NearbyPage /> },
      { path: "ranks", element: <RankFinderPage /> },
      { path: "places/:placeId", element: <PlaceDetailPage /> },
      { path: "routes", element: <RouteFinderPage /> },
      { path: "signals", element: <SignalGuidePage /> },
      { path: "fares", element: <FaresPage /> },
      { path: "walk-trail", element: <WalkTrailPage /> },
      { path: "safety", element: <SafetyPage /> },
      { path: "emergency", element: <EmergencyPage /> },
      { path: "e-hailing", element: <PickupInfoPage /> },
      { path: "alerts", element: <AlertsPage /> },
      { path: "report", element: <ReportPage /> },
      { path: "help", element: <HelpPage /> },
      { path: "account", element: <AccountPage /> },
      { path: "account/verify", element: <VerifyEmailPage /> },
      { path: "account/forgot-password", element: <ForgotPasswordPage /> },
      { path: "account/reset-password", element: <ResetPasswordPage /> },
      { path: "admin", element: <AdminPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
