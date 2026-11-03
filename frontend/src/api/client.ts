/**
 * The one place where the frontend talks to the backend.
 *
 * - Every request goes to /api/v1 on the SAME origin (Vite proxies it in dev,
 *   nginx in production), so the session cookie stays first-party.
 * - Errors come back as RFC 9457 "problem details" and are turned into ApiError.
 */

const BASE = "/api/v1";

export type QueryParams = Record<string, string | number | undefined | null>;

export class ApiError extends Error {
  readonly status: number;
  readonly type: string;
  readonly fieldErrors: Record<string, string[]>;

  constructor(status: number, type: string, message: string, fieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.type = type;
    this.fieldErrors = fieldErrors;
  }
}

export function buildUrl(path: string, params: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return `${BASE}${path}${query ? `?${query}` : ""}`;
}

/** Friendly wording for passengers; technical details stay in the console. */
function messageFor(status: number): string {
  if (status === 0) return "You seem to be offline. Check your connection and try again.";
  if (status === 404) return "We couldn't find that.";
  if (status === 429) return "Too many requests. Please wait a moment and try again.";
  if (status >= 500) return "Something went wrong on our side. Please try again.";
  return "That request didn't work. Please check and try again.";
}

export function apiGet<T>(path: string, params?: QueryParams, signal?: AbortSignal): Promise<T> {
  return send<T>(buildUrl(path, params), { headers: { Accept: "application/json" }, signal });
}

/** Django's CSRF cookie, sent back as a header on writes (needed once people log in). */
function csrfToken(): string | undefined {
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith("csrftoken="))
    ?.split("=")[1];
}

export function apiPost<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const token = csrfToken();
  return send<T>(buildUrl(path), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", ...(token ? { "X-CSRFToken": token } : {}) },
    body: JSON.stringify(body),
    signal,
  });
}

async function send<T>(url: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, credentials: "same-origin" });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError(0, "network_error", messageFor(0));
  }

  if (response.ok) return (await response.json()) as T;

  let type = "error";
  let fieldErrors = {};
  let detail: string | undefined;
  try {
    const problem = await response.json();
    type = problem.type ?? type;
    fieldErrors = problem.errors ?? {};
    detail = problem.detail;
  } catch {
    // Not JSON (e.g. a proxy error page). Use the generic message.
  }
  // Our "service unavailable" details are written for passengers ("The assistant isn't switched on yet.").
  const message = response.status === 503 && detail ? detail : messageFor(response.status);
  throw new ApiError(response.status, type, message, fieldErrors);
}
