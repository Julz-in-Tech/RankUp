/**
 * Short names for the API types.
 *
 * These come from schema.d.ts, which is GENERATED from backend/openapi.yaml
 * (`npm run api:types`). Never hand-write API shapes: if the backend changes,
 * regenerate and let TypeScript show what broke.
 */
import type { components } from "./schema";

type Schemas = components["schemas"];

export type Area = Schemas["Area"];
export type Category = Schemas["Category"];
export type Place = Schemas["Place"];
export type PlaceDetail = Schemas["PlaceDetail"];
export type PaginatedPlaceList = Schemas["PaginatedPlaceList"];
export type Verification = Schemas["Verification"];
export type WalkingRoute = Schemas["WalkingRoute"];
export type ReverseGeocode = Schemas["ReverseGeocode"];
export type ChatReply = Schemas["ChatReply"];
export type ChatInput = Schemas["ChatInputRequest"];
export type AssistantStatus = Schemas["AssistantStatus"];
// A place's location is null while it hasn't been mapped yet; LatLng itself is always a real point.
export type LatLng = NonNullable<Place["location"]>;
