import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { vi } from "vitest";

import { makeQueryClient, Providers } from "../app/Providers";
import { routes } from "../app/routes";

/** Render the real app (real routes and shell) at a given URL. */
export function renderApp(path = "/") {
  const client = makeQueryClient();
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return { router, ...render(<Providers client={client}><RouterProvider router={router} /></Providers>) };
}

type Handler = (url: URL) => { status?: number; body: unknown } | undefined;

/** Fake the backend: each handler gets the request URL and may return a response. */
export function mockApi(...handlers: Handler[]) {
  // Typed like fetch (input, init) so tests can inspect a request's method and body.
  const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async (input) => {
    const url = new URL(String(input), "http://localhost");
    for (const handler of handlers) {
      const result = handler(url);
      if (result) {
        return new Response(JSON.stringify(result.body), {
          status: result.status ?? 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    }
    return new Response(JSON.stringify({ type: "not_found", status: 404 }), { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Fake browser geolocation. */
export function mockGeolocation(result: { lat: number; lng: number } | "denied") {
  // Typed like the real API, so tests can also inspect the options a page asked for.
  const getCurrentPosition = vi.fn<
    (success: PositionCallback, failure?: PositionErrorCallback, options?: PositionOptions) => void
  >((success, failure) => {
    if (result === "denied") {
      failure?.({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: "denied" } as GeolocationPositionError);
    } else {
      success({ coords: { latitude: result.lat, longitude: result.lng, accuracy: 20 } } as GeolocationPosition);
    }
  });
  Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition }, configurable: true });
  return getCurrentPosition;
}
