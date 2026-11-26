/**
 * Who is signed in, and the account actions (docs/features/09-accounts.md).
 *
 * The session lives in an HttpOnly cookie that JavaScript can't read. The app only
 * ever asks the server "who am I?" (GET /auth/session). Nothing is kept in
 * localStorage: no tokens, no user details.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError, apiDelete, apiGet, apiPatch, apiPost } from "./client";
import type {
  LoginResult,
  Message,
  MfaSetup,
  MyReport,
  RecoveryCodes,
  SavedPlace,
  Session,
  SessionUser,
} from "./types";

export const SESSION_KEY = ["session"] as const;

/** The signed-in user, or null. Never throws for "not signed in". */
export function useSession() {
  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: async ({ signal }) => {
      try {
        return await apiGet<SessionUser>("/auth/session", undefined, signal);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

/** After signing in or out, everything personal is refetched (or dropped). */
function useRefreshAfterAuthChange() {
  const client = useQueryClient();
  return async () => {
    await client.invalidateQueries({ queryKey: SESSION_KEY });
    client.removeQueries({ queryKey: ["me"] });
    client.removeQueries({ queryKey: ["admin"] });
  };
}

export function useLogin() {
  const refresh = useRefreshAfterAuthChange();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) => apiPost<LoginResult>("/auth/login", body),
    onSuccess: refresh,
  });
}

export function useLogout() {
  const refresh = useRefreshAfterAuthChange();
  return useMutation({ mutationFn: () => apiPost<Message>("/auth/logout", {}), onSuccess: refresh });
}

export function useRegister() {
  return useMutation({
    mutationFn: (body: { email: string; password: string; display_name?: string }) =>
      apiPost<Message>("/auth/register", body),
  });
}

export function useVerifyEmail() {
  const refresh = useRefreshAfterAuthChange();
  return useMutation({ mutationFn: (token: string) => apiPost<Message>("/auth/verify-email", { token }), onSuccess: refresh });
}

export function useResendVerification() {
  return useMutation({ mutationFn: () => apiPost<Message>("/auth/verify-email/resend", {}) });
}

export function useRequestPasswordReset() {
  return useMutation({ mutationFn: (email: string) => apiPost<Message>("/auth/password-reset/request", { email }) });
}

export function useConfirmPasswordReset() {
  return useMutation({
    mutationFn: (body: { uid: string; token: string; new_password: string }) =>
      apiPost<Message>("/auth/password-reset/confirm", body),
  });
}

// --- Staff two-step verification --------------------------------------------------------

export function useMfaSetup() {
  return useMutation({ mutationFn: () => apiPost<MfaSetup>("/auth/mfa/setup", {}) });
}

export function useMfaConfirm() {
  const refresh = useRefreshAfterAuthChange();
  return useMutation({ mutationFn: (code: string) => apiPost<RecoveryCodes>("/auth/mfa/confirm", { code }), onSuccess: refresh });
}

export function useMfaVerify() {
  const refresh = useRefreshAfterAuthChange();
  return useMutation({
    mutationFn: (body: { code: string } | { recovery_code: string }) => apiPost<SessionUser>("/auth/mfa/verify", body),
    onSuccess: refresh,
  });
}

// --- My account -------------------------------------------------------------------------

export function useUpdateProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (display_name: string) => apiPatch<SessionUser>("/me", { display_name }),
    onSuccess: (user) => client.setQueryData(SESSION_KEY, user),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: { current_password: string; new_password: string }) => apiPost<Message>("/me/change-password", body),
  });
}

export function useDeleteAccount() {
  const refresh = useRefreshAfterAuthChange();
  return useMutation({ mutationFn: (password: string) => apiDelete("/me", { password }), onSuccess: refresh });
}

export function useMySessions(enabled: boolean) {
  return useQuery({
    queryKey: ["me", "sessions"],
    queryFn: ({ signal }) => apiGet<Session[]>("/me/sessions", undefined, signal),
    enabled,
  });
}

export function useSignOutOtherDevices() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => apiDelete<Message>("/me/sessions"),
    onSuccess: () => client.invalidateQueries({ queryKey: ["me", "sessions"] }),
  });
}

export function useMyReports(enabled: boolean) {
  return useQuery({
    queryKey: ["me", "reports"],
    queryFn: ({ signal }) => apiGet<MyReport[]>("/me/reports", undefined, signal),
    enabled,
  });
}

export function useSavedPlaces(enabled: boolean) {
  return useQuery({
    queryKey: ["me", "saved-places"],
    queryFn: ({ signal }) => apiGet<SavedPlace[]>("/me/saved-places", undefined, signal),
    enabled,
  });
}

export function useSavePlace() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { label: string; place_id?: string; area_id?: string }) => apiPost<SavedPlace>("/me/saved-places", body),
    onSuccess: () => client.invalidateQueries({ queryKey: ["me", "saved-places"] }),
  });
}

export function useRemoveSavedPlace() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/me/saved-places/${id}`),
    onSuccess: () => client.invalidateQueries({ queryKey: ["me", "saved-places"] }),
  });
}

/** "Download my data": fetched as JSON, then handed to the browser as a file. */
export async function downloadMyData() {
  const data = await apiGet<unknown>("/me/export");
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "rankup-my-data.json";
  link.click();
  URL.revokeObjectURL(url);
}
