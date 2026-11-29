/**
 * The one place where the frontend talks to the backend.
 *
 * - Every request goes to /api/v1 on the SAME origin (Vite proxies it in dev,
 *   nginx in production), so the session cookie stays first-party.
 * - Errors come back as RFC 9457 "problem details" and are turned into ApiError.
 */

// Same origin, never the API's own address: the browser would block a cross-site call
// (no CORS on the API, and the site's CSP allows only connect-src 'self'), and the
// session cookie would stop being first-party. Vite (dev) and vercel.json (production)
// forward /api to the backend.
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

/**
 * Django only accepts a change (POST, PATCH, DELETE) from a signed-in browser when it
 * carries the CSRF cookie's value in a header. The cookie is set by GET /auth/csrf,
 * fetched once the first time a change is made.
 */
async function ensureCsrf(): Promise<string | undefined> {
  if (!csrfToken()) {
    try {
      await fetch(buildUrl("/auth/csrf"), { credentials: "same-origin", headers: { Accept: "application/json" } });
    } catch {
      // Offline: the request below will fail with a clear message anyway.
    }
  }
  return csrfToken();
}

async function write<T>(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const token = await ensureCsrf();
  return send<T>(buildUrl(path), {
    method,
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { "X-CSRFToken": token } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });
}

export function apiPost<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return write<T>("POST", path, body, signal);
}

export function apiPatch<T>(path: string, body: unknown): Promise<T> {
  return write<T>("PATCH", path, body);
}

export function apiDelete<T = null>(path: string, body?: unknown): Promise<T> {
  return write<T>("DELETE", path, body);
}

async function send<T>(url: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, credentials: "same-origin" });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError(0, "network_error", messageFor(0));
  }

  if (response.status === 204) return null as T;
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
  // Some details are written for people and are the most useful thing to show:
  // "service unavailable" explanations, sign-in and permission messages, and conflicts.
  const message = [401, 403, 409, 503].includes(response.status) && detail ? detail : messageFor(response.status);
  throw new ApiError(response.status, type, message, fieldErrors);
}
