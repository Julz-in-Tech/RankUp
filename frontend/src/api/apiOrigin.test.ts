/**
 * The browser must only ever call the site's own /api (same origin).
 *
 * Why: the live site's Content Security Policy allows `connect-src 'self'` only, and the
 * session cookie must stay first-party. Vercel (vercel.json) and Vite (vite.config.ts)
 * forward /api to the backend. A hard-coded backend address broke every request in
 * production once (commit 716a718); these tests stop that from coming back.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import indexHtml from "../../index.html?raw";
import vercelConfig from "../../vercel.json";
import { apiGet, apiPost, buildUrl } from "./client";

const vercel = vercelConfig as {
  rewrites: { source: string; destination: string }[];
  headers: { source: string; headers: { key: string; value: string }[] }[];
};

/** Every source file the app is built from, as text (tests and type declarations excluded). */
const sources = Object.entries(
  import.meta.glob<string>("../**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }),
).filter(([path]) => !/\.test\.tsx?$/.test(path) && !path.endsWith(".d.ts"));

/** The CSP the site sends, as { directive: [values] }. */
function contentSecurityPolicy(): Record<string, string[]> {
  const header = vercel.headers.flatMap((h) => h.headers).find((h) => h.key === "Content-Security-Policy");
  expect(header, "vercel.json must send a Content-Security-Policy").toBeDefined();
  return Object.fromEntries(
    header!.value
      .split(";")
      .map((part) => part.trim().split(/\s+/))
      .filter((words) => words[0])
      .map(([name, ...values]) => [name!, values]),
  );
}

describe("API requests stay on the site's own origin", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("builds relative /api/v1 URLs, never an absolute backend address", () => {
    for (const url of [buildUrl("/auth/session"), buildUrl("/places/nearby", { lat: -26.2, lng: 28 }), buildUrl("/alerts")]) {
      expect(url.startsWith("/api/v1/")).toBe(true);
      expect(url).not.toMatch(/^[a-z]+:\/\//i);
    }
  });

  it("no app source file hard-codes the backend's address", () => {
    expect(sources.length).toBeGreaterThan(20); // the glob really found the app
    const offenders = sources
      .filter(([, text]) => /onrender\.com|localhost:80\d\d|127\.0\.0\.1:80\d\d/.test(text))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });

  it("the session check is a same-origin GET with first-party cookies", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "u1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await apiGet("/auth/session");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/auth/session");
    expect(init.credentials).toBe("same-origin");
  });

  it("a sign-in first gets the CSRF cookie, then sends its value as X-CSRFToken, all same-origin", async () => {
    document.cookie = "csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === "/api/v1/auth/csrf") document.cookie = "csrftoken=abc123";
      return new Response(JSON.stringify({ detail: "ok" }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await apiPost("/auth/login", { email: "a@example.com", password: "x" });

    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
    expect(calls.map(([url]) => url)).toEqual(["/api/v1/auth/csrf", "/api/v1/auth/login"]);
    for (const [, init] of calls) expect(init.credentials).toBe("same-origin");
    const login = calls[1]![1];
    expect(login.method).toBe("POST");
    expect((login.headers as Record<string, string>)["X-CSRFToken"]).toBe("abc123");
    document.cookie = "csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
  });

  it("nothing about sign-in is kept in localStorage", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id: "u1" }), { status: 200 })));
    await apiGet("/auth/session");
    expect(localStorage.length).toBe(0);
  });
});

describe("vercel.json", () => {
  it("forwards /api to the Render backend, before the page fallback", () => {
    const api = vercel.rewrites.findIndex((r) => r.source === "/api/:path*");
    const pages = vercel.rewrites.findIndex((r) => r.source === "/(.*)");
    expect(api).toBeGreaterThanOrEqual(0);
    expect(vercel.rewrites[api]!.destination).toBe("https://rankup-api-8fjn.onrender.com/api/:path*");
    expect(pages).toBeGreaterThan(api); // otherwise /api/... would get index.html
  });

  it("keeps the whole path: /api/<anything> maps to the same path on the backend", () => {
    // Vercel's ":path*" captures every remaining segment; query strings are passed through
    // untouched. Mirror the rule to show the paths the app uses survive intact.
    const { source, destination } = vercel.rewrites.find((r) => r.source === "/api/:path*")!;
    const prefix = source.replace(":path*", "");
    const forward = (path: string) => destination.replace(":path*", path.slice(prefix.length));
    expect(forward("/api/v1/places/nearby")).toBe("https://rankup-api-8fjn.onrender.com/api/v1/places/nearby");
    expect(forward("/api/v1/auth/session")).toBe("https://rankup-api-8fjn.onrender.com/api/v1/auth/session");
    expect(forward("/api/v1/alerts/abc/votes")).toBe("https://rankup-api-8fjn.onrender.com/api/v1/alerts/abc/votes");
  });

  it("keeps a strict CSP: connect-src is 'self' only, never a wildcard", () => {
    const csp = contentSecurityPolicy();
    expect(csp["connect-src"]).toEqual(["'self'"]);
    for (const [directive, values] of Object.entries(csp)) {
      expect(values, `${directive} must not allow everything`).not.toContain("*");
    }
    expect(csp["default-src"]).toEqual(["'self'"]);
    expect(csp["frame-ancestors"]).toEqual(["'none'"]);
  });

  it("index.html has no CSP of its own that could differ from vercel.json", () => {
    expect(indexHtml).not.toMatch(/http-equiv=["']?Content-Security-Policy/i);
  });
});
