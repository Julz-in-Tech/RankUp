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
export type Route = Schemas["Route"];
export type PickupNotice = Schemas["PickupNotice"];
export type EhailingService = Schemas["EhailingService"];
export type SafetyNotice = Schemas["SafetyNotice"];
export type EmergencyContact = Schemas["EmergencyContact"];
export type Alert = Schemas["Alert"];
export type AlertTypeOption = Schemas["AlertType"];
export type AlertReported = Schemas["AlertReported"];
export type AlertInput = Schemas["AlertInputRequest"];
export type AlertVote = Schemas["AlertVoteInputRequest"]["vote"];
export type ReportInput = Schemas["ReportInputRequest"];
export type ReportCreated = Schemas["ReportCreated"];
export type SessionUser = Schemas["SessionUser"];
export type LoginResult = Schemas["LoginResult"];
export type Message = Schemas["Message"];
export type Session = Schemas["Session"];
export type MfaSetup = Schemas["MfaSetup"];
export type RecoveryCodes = Schemas["RecoveryCodes"];
export type SavedPlace = Schemas["SavedPlace"];
export type MyReport = Schemas["MyReport"];
export type StaffReport = Schemas["StaffReport"];
export type StaffAlert = Schemas["StaffAlert"];
export type StaffSafetyNotice = Schemas["StaffSafetyNotice"];
export type PaginatedStaffReportList = Schemas["PaginatedStaffReportList"];
export type PaginatedAuditList = Schemas["PaginatedAuditList"];
export type PaginatedStaffUserList = Schemas["PaginatedStaffUserList"];
export type Stats = Schemas["Stats"];
export type FareTable = Schemas["FareTable"];
export type TaxiFare = Schemas["TaxiFare"];
export type FareSubmitted = Schemas["FareSubmitted"];
export type StaffTaxiFare = Schemas["StaffTaxiFare"];
