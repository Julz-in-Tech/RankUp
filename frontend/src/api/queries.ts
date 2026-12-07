/**
 * TanStack Query hooks: one per endpoint. They handle caching, loading and
 * error states, so components just read { data, isPending, error }.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiGet, apiPost } from "./client";
import type {
  Alert,
  AlertInput,
  AlertReported,
  AlertTypeOption,
  AlertVote,
  Area,
  Category,
  EhailingService,
  EmergencyContact,
  FareSubmitted,
  FareTable,
  LatLng,
  PaginatedPlaceList,
  PickupNotice,
  PlaceDetail,
  ReportCreated,
  ReportInput,
  ReverseGeocode,
  Route,
  SafetyNotice,
  TaxiFare,
  WalkingRoute,
} from "./types";

/** The server never returns more than 50 per page. */
export const MAX_PAGE_SIZE = 50;

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: ({ signal }) => apiGet<Category[]>("/categories", undefined, signal),
    staleTime: 60 * 60 * 1000, // categories rarely change
  });
}

export interface PlacesQuery {
  origin: LatLng | null;
  radiusM: number;
  categories: string[];
  /** When set (2+ characters), search by name instead of listing nearby places. */
  text?: string;
}

export function usePlaces({ origin, radiusM, categories, text }: PlacesQuery) {
  const searching = (text?.trim().length ?? 0) >= 2;
  const categoryParam = categories.length ? categories.join(",") : undefined;

  return useQuery({
    queryKey: ["places", { origin, radiusM, categoryParam, text: searching ? text : null }],
    queryFn: ({ signal }) =>
      searching
        ? apiGet<PaginatedPlaceList>(
            "/places/search",
            {
              q: text!.trim(),
              lat: origin?.lat,
              lng: origin?.lng,
              radius_m: origin ? radiusM : undefined,
              categories: categoryParam,
              page_size: MAX_PAGE_SIZE,
            },
            signal,
          )
        : apiGet<PaginatedPlaceList>(
            "/places/nearby",
            {
              lat: origin!.lat,
              lng: origin!.lng,
              radius_m: radiusM,
              categories: categoryParam,
              page_size: MAX_PAGE_SIZE,
            },
            signal,
          ),
    enabled: searching || origin !== null,
    placeholderData: keepPreviousData, // keep old results visible while filters change
  });
}

export function usePlace(id: string | undefined) {
  return useQuery({
    queryKey: ["place", id],
    queryFn: ({ signal }) => apiGet<PlaceDetail>(`/places/${id}`, undefined, signal),
    enabled: Boolean(id),
  });
}

export function useAreaSearch(text: string) {
  const q = text.trim();
  return useQuery({
    queryKey: ["areas", q],
    queryFn: ({ signal }) => apiGet<Area[]>("/areas/search", { q }, signal),
    enabled: q.length >= 2,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * A walking route between two points (calculated by our backend, which asks a
 * routing service). Called when the user asks for it, not as a query: the start
 * point is the user's location, which we don't keep in any cache longer than needed.
 */
export function fetchWalkingRoute(from: LatLng, to: LatLng, signal?: AbortSignal) {
  return apiGet<WalkingRoute>(
    "/directions/walking",
    { from_lat: from.lat, from_lng: from.lng, to_lat: to.lat, to_lng: to.lng },
    signal,
  );
}

/**
 * The street address at a point ("you are near …"), looked up by our backend.
 * Rounded to ~10 m so tiny GPS jitter doesn't cause new lookups (the address
 * service allows only one request per second). Kept in memory only.
 */
export function useAddress(point: LatLng | null) {
  const lat = point ? Math.round(point.lat * 10_000) / 10_000 : null;
  const lng = point ? Math.round(point.lng * 10_000) / 10_000 : null;
  return useQuery({
    queryKey: ["address", lat, lng],
    queryFn: ({ signal }) => apiGet<ReverseGeocode>("/geocode/reverse", { lat, lng }, signal),
    enabled: lat !== null && lng !== null,
    staleTime: Infinity,
    gcTime: 10 * 60 * 1000,
    retry: false,
  });
}

// --- Routes (features/04) -------------------------------------------------------------

/** Taxi routes to a destination; with a start point, only from ranks nearby (closest first). */
export function useRouteSearch(to: string, from: LatLng | null) {
  const q = to.trim();
  return useQuery({
    queryKey: ["routes", q, from?.lat, from?.lng],
    queryFn: ({ signal }) =>
      apiGet<Route[]>("/routes/search", { to_q: q, from_lat: from?.lat, from_lng: from?.lng }, signal),
    enabled: q.length >= 2,
  });
}

// --- E-hailing pickup notices (features/06) ---------------------------------------------

export function usePickupNotices(origin: LatLng | null, service: string) {
  return useQuery({
    queryKey: ["pickup-notices", origin?.lat, origin?.lng, service],
    queryFn: ({ signal }) =>
      apiGet<PickupNotice[]>(
        "/pickup-notices",
        { lat: origin?.lat, lng: origin?.lng, radius_m: origin ? 20_000 : undefined, service: service || undefined },
        signal,
      ),
  });
}

export function useEhailingServices() {
  return useQuery({
    queryKey: ["ehailing-services"],
    queryFn: ({ signal }) => apiGet<EhailingService[]>("/ehailing-services", undefined, signal),
    staleTime: 60 * 60 * 1000,
  });
}

// --- Safety centre (features/07) --------------------------------------------------------

export function useSafetyNotices(origin: LatLng | null) {
  return useQuery({
    queryKey: ["safety-notices", origin?.lat, origin?.lng],
    queryFn: ({ signal }) =>
      apiGet<SafetyNotice[]>("/safety/notices", { lat: origin?.lat, lng: origin?.lng }, signal),
  });
}

export function useEmergencyContacts() {
  return useQuery({
    queryKey: ["emergency-contacts"],
    queryFn: ({ signal }) => apiGet<EmergencyContact[]>("/safety/emergency-contacts", undefined, signal),
    staleTime: 60 * 60 * 1000,
  });
}

// --- Reports (features/08) --------------------------------------------------------------

export function useSubmitReport() {
  return useMutation({ mutationFn: (report: ReportInput) => apiPost<ReportCreated>("/reports", report) });
}

// --- Live alerts (features/17, D21) -----------------------------------------------------

export const ALERTS_RADIUS_M = 15_000;

/** Live alerts near a point. Refreshed every minute while the page is open, like a traffic app. */
export function useAlerts(origin: LatLng | null) {
  return useQuery({
    queryKey: ["alerts", origin?.lat, origin?.lng],
    queryFn: ({ signal }) =>
      apiGet<Alert[]>("/alerts", { lat: origin!.lat, lng: origin!.lng, radius_m: ALERTS_RADIUS_M }, signal),
    enabled: origin !== null,
    refetchInterval: 60_000,
  });
}

export function useAlertTypes() {
  return useQuery({
    queryKey: ["alert-types"],
    queryFn: ({ signal }) => apiGet<AlertTypeOption[]>("/alerts/types", undefined, signal),
    staleTime: 60 * 60 * 1000,
  });
}

export function useReportAlert() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (alert: AlertInput) => apiPost<AlertReported>("/alerts", alert),
    onSuccess: () => client.invalidateQueries({ queryKey: ["alerts"] }),
  });
}

export function useVoteOnAlert() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, vote }: { id: string; vote: AlertVote }) => apiPost<Alert>(`/alerts/${id}/votes`, { vote }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["alerts"] }),
  });
}

// --- Fares (features/19) ----------------------------------------------------------------

export function useFares() {
  return useQuery({
    queryKey: ["fares"],
    queryFn: ({ signal }) => apiGet<FareTable[]>("/fares", undefined, signal),
    staleTime: 60 * 60 * 1000,
  });
}

/** Approved minibus-taxi fares from one rank (the card that opens when you tap a rank). */
export function useRankFares(placeId: string | undefined) {
  return useQuery({
    queryKey: ["taxi-fares", "from", placeId],
    queryFn: ({ signal }) => apiGet<TaxiFare[]>("/fares/taxi", { origin_place_id: placeId }, signal),
    enabled: Boolean(placeId),
  });
}

/** Approved minibus-taxi fares (D25), optionally filtered by destination. */
export function useTaxiFares(destination: string) {
  const q = destination.trim();
  return useQuery({
    queryKey: ["taxi-fares", q],
    queryFn: ({ signal }) => apiGet<TaxiFare[]>("/fares/taxi", { q: q || undefined }, signal),
  });
}

export function useSubmitTaxiFare() {
  return useMutation({
    mutationFn: (body: { origin_place_id: string; destination: string; amount: string }) =>
      apiPost<FareSubmitted>("/fares/taxi", body),
  });
}
