/**
 * TanStack Query hooks: one per endpoint. They handle caching, loading and
 * error states, so components just read { data, isPending, error }.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { apiGet } from "./client";
import type { Area, Category, LatLng, PaginatedPlaceList, PlaceDetail } from "./types";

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
