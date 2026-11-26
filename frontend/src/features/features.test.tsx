/**
 * Route finder, e-hailing notices, safety centre, emergency numbers, reports and
 * live alerts, rendered in the real app with a fake backend.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Alert, EmergencyContact, PickupNotice, Route } from "../api/types";
import { mockApi, mockGeolocation, renderApp } from "../test/utils";

const verification = {
  status: "community_reported",
  status_label: "Reported by the community – not confirmed",
  source: { name: "Owner report", kind: "community", url: "" },
  last_verified_at: null,
  is_stale: true,
  is_dev_fixture: false,
} as const;

const route: Route = {
  id: "r1",
  origin: { id: "p1", name: "Bree Street Taxi Rank", address_text: "Bree Street", location: { lat: -26.2, lng: 28.03 } },
  destination_label: "Rosebank",
  destination_area: null,
  direction_notes: "",
  passenger_instructions: "Ask a rank marshal which queue goes to Rosebank.",
  distance_m: 640,
  note: "Routes can change. Always confirm the destination with the driver before you get in.",
  fare: { amount: 19, reported_on: "2026-11-26", source: "RankUp team", status_label: "Reported by the community – not confirmed" },
  verification,
};

const notice: PickupNotice = {
  id: "n1",
  notice_type: "reported_dispute",
  notice_type_label: "Reported issue – check before you go",
  title: "E-hailing pickups discouraged at Park Station",
  description: "A December 2025 news report says pickups are discouraged.",
  alternative_pickup: "209 Smit Street",
  place: { id: "p2", name: "Johannesburg Park Station" },
  location: { lat: -26.195, lng: 28.041 },
  services: [],
  reported_at: "2025-12-18T00:00:00Z",
  expires_at: null,
  distance_m: null,
  verification: {
    ...verification,
    status: "unverified",
    status_label: "Not yet verified",
    source: { name: "Daily Maverick", kind: "news", url: "https://www.dailymaverick.co.za/article/x" },
  },
};

const contact: EmergencyContact = {
  id: "c1",
  name: "Police (SAPS Flying Squad)",
  phone: "10111",
  description: "Crime in progress.",
  region: "South Africa",
  source: { name: "Western Cape Government", kind: "official", url: "https://www.westerncape.gov.za/x" },
  last_verified_at: "2026-11-12T00:00:00Z",
};

const alert: Alert = {
  id: "a1",
  alert_type: "taxi_strike",
  alert_type_label: "Taxi strike or shutdown",
  location: { lat: -26.2, lng: 28.036 },
  reported_at: new Date(Date.now() - 5 * 60_000).toISOString(),
  last_confirmed_at: new Date().toISOString(),
  expires_at: new Date(Date.now() + 3600_000).toISOString(),
  still_there_count: 3,
  gone_count: 0,
  status_label: "Reported by the community – not confirmed",
  distance_m: 420,
};

const json = (path: string, body: unknown, status = 200) => (url: URL) =>
  url.pathname === `/api/v1${path}` ? { status, body } : undefined;

describe("route finder", () => {
  it("shows routes with the source, the confirm note and useful links", async () => {
    const fetchMock = mockApi(json("/routes/search", [route]));
    renderApp("/routes");
    await userEvent.type(screen.getByLabelText("Where are you going?"), "Rosebank");
    await userEvent.click(screen.getByRole("button", { name: /find routes/i }));

    const card = await screen.findByRole("article", { name: /bree street taxi rank to rosebank/i });
    expect(within(card).getByText(/always confirm the destination with the driver/i)).toBeInTheDocument();
    expect(within(card).getByText("R19")).toBeInTheDocument();
    expect(within(card).getByText(/fare reported 26 Nov 2026 · not confirmed/i)).toBeInTheDocument();
    expect(within(card).getByText("Reported by the community – not confirmed")).toBeInTheDocument();
    expect(within(card).getByText("Owner report")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /directions to the rank/i })).toHaveAttribute("href", "/places/p1");
    expect(within(card).getByRole("link", { name: /how to stop this taxi/i })).toHaveAttribute("href", "/signals");
    expect(within(card).getByRole("link", { name: /report wrong info/i })).toHaveAttribute(
      "href",
      "/report?type=wrong_route_info&target_type=route&target_id=r1",
    );
    expect(String(fetchMock.mock.calls.at(-1)?.[0])).toContain("to_q=Rosebank");
  });

  it("says honestly when there is no route", async () => {
    mockApi(json("/routes/search", []));
    renderApp("/routes");
    await userEvent.type(screen.getByLabelText("Where are you going?"), "Durban");
    await userEvent.click(screen.getByRole("button", { name: /find routes/i }));
    expect(await screen.findByText("We haven't verified a taxi route for this trip yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /tell us a route you know/i })).toHaveAttribute("href", "/report?type=wrong_route_info");
  });
});

describe("e-hailing pickup information", () => {
  it("shows the type badge in words, dates, source link and the safer pickup tip", async () => {
    mockApi(json("/pickup-notices", [notice]), json("/ehailing-services", [{ code: "uber", name: "Uber" }]));
    renderApp("/e-hailing");
    const card = await screen.findByRole("article", { name: notice.title });
    expect(within(card).getByText("Reported issue – check before you go")).toBeInTheDocument();
    expect(within(card).getByText(/consider meeting your driver at 209 Smit Street/i)).toBeInTheDocument();
    expect(within(card).getByText("All e-hailing services")).toBeInTheDocument();
    expect(within(card).getByText("18 Dec 2025")).toBeInTheDocument();
    const source = within(card).getByRole("link", { name: /daily maverick/i });
    expect(source).toHaveAttribute("rel", "noopener noreferrer");
    expect(within(card).getByRole("link", { name: /is this wrong/i })).toHaveAttribute(
      "href",
      "/report?type=other&target_type=pickup_notice&target_id=n1",
    );
  });

  it("filters by service", async () => {
    const fetchMock = mockApi(json("/pickup-notices", []), json("/ehailing-services", [{ code: "bolt", name: "Bolt" }]));
    renderApp("/e-hailing");
    await userEvent.click(await screen.findByRole("button", { name: "Bolt" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([u]) => String(u).includes("service=bolt"))).toBe(true));
  });
});

describe("safety centre and emergency numbers", () => {
  it("lists emergency numbers as tap-to-call links with their source", async () => {
    mockApi(json("/safety/emergency-contacts", [contact]));
    renderApp("/emergency");
    const call = await screen.findByRole("link", { name: "Call Police (SAPS Flying Squad) on 10111" });
    expect(call).toHaveAttribute("href", "tel:10111");
    expect(screen.getByText("RankUp is not an emergency service.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Western Cape Government" })).toHaveAttribute("href", contact.source.url);
  });

  it("shows notices, the live alerts link and the report link", async () => {
    mockApi(json("/safety/notices", []));
    renderApp("/safety");
    expect(await screen.findByText(/there are no current safety notices/i)).toBeInTheDocument();
    // The card on the page (the menu also has a "Live Alerts" link).
    expect(screen.getByRole("link", { name: /reported by passengers near you/i })).toHaveAttribute("href", "/alerts");
    expect(screen.getByRole("link", { name: /report a problem/i })).toHaveAttribute("href", "/report");
  });
});

describe("reports", () => {
  it("sends a pre-filled correction and shows the private confirmation", async () => {
    const fetchMock = mockApi(json("/reports", { id: "x", status: "submitted" }, 201));
    renderApp("/report?type=wrong_route_info&target_type=route&target_id=r1");
    expect(screen.getByText("You're reporting a taxi route.")).toBeInTheDocument();
    expect(screen.getByText(/your report is private/i)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Describe it"), "This taxi now leaves from the other queue.");
    await userEvent.click(screen.getByRole("button", { name: /send report/i }));

    expect(await screen.findByText("Thank you. Your report was sent.")).toBeInTheDocument();
    const [, init] = fetchMock.mock.calls.at(-1)!;
    expect(JSON.parse(String(init!.body))).toEqual({
      report_type: "wrong_route_info",
      description: "This taxi now leaves from the other queue.",
      target_type: "route",
      target_id: "r1",
    });
  });

  it("explains that safety reports need an account and does not send them", async () => {
    mockApi();
    renderApp("/report?type=harassment");
    expect(screen.getByText(/safety reports need an account/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send report/i })).toBeDisabled();
  });

  it("explains the daily limit on 429", async () => {
    mockApi(json("/reports", { type: "throttled", status: 429 }, 429));
    renderApp("/report");
    await userEvent.type(screen.getByLabelText("Describe it"), "The rank has moved across the road.");
    await userEvent.click(screen.getByRole("button", { name: /send report/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/several reports today/i);
  });
});

describe("live alerts", () => {
  it("shows nearby alerts labelled unconfirmed, and lets you confirm one", async () => {
    mockGeolocation({ lat: -26.2, lng: 28.04 });
    const fetchMock = mockApi(
      json("/alerts", [alert]),
      json("/alerts/types", [{ code: "taxi_strike", label: "Taxi strike or shutdown" }]),
      json("/alerts/a1/votes", { ...alert, still_there_count: 4 }),
      json("/geocode/reverse", { address: "Bree Street" }),
    );
    renderApp("/alerts");
    await userEvent.click(screen.getByRole("button", { name: /use my location/i }));

    const card = await screen.findByRole("article", { name: /taxi strike or shutdown/i });
    expect(within(card).getByText("Reported by the community – not confirmed")).toBeInTheDocument();
    expect(within(card).getByText(/5 min ago/)).toBeInTheDocument();
    expect(within(card).getByText(/3 people say it's still happening/)).toBeInTheDocument();

    await userEvent.click(within(card).getByRole("button", { name: /still there/i }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u, i]) => String(u).endsWith("/alerts/a1/votes") && i?.method === "POST")).toBe(true),
    );
  });

  it("reports a strike at your location (type + rounded location only)", async () => {
    mockGeolocation({ lat: -26.2, lng: 28.04 });
    const fetchMock = mockApi(
      json("/alerts/types", [{ code: "taxi_strike", label: "Taxi strike or shutdown" }]),
      (url) => (url.pathname === "/api/v1/alerts" ? { status: 201, body: { created: true, alert } } : undefined),
      json("/geocode/reverse", { address: "Bree Street" }),
    );
    renderApp("/alerts");
    await userEvent.click(screen.getByRole("button", { name: /use my location/i }));
    const panel = await screen.findByRole("region", { name: /report what's happening/i });
    await userEvent.click(await within(panel).findByRole("button", { name: "Taxi strike or shutdown" }));
    await userEvent.click(within(panel).getByRole("button", { name: /send alert/i }));

    expect(await within(panel).findByText(/your alert is on the map/i)).toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(JSON.parse(String(post[1]!.body))).toEqual({
      alert_type: "taxi_strike",
      location: { lat: -26.2, lng: 28.04 },
    });
  });

  it("asks for a starting point first", () => {
    mockApi();
    renderApp("/alerts");
    expect(screen.getByText(/choose where you are to see alerts nearby/i)).toBeInTheDocument();
  });
});

describe("walk trail", () => {
  it("records a walk on this phone only, shows distance, and forgets it when you start again", async () => {
    let send: ((p: GeolocationPosition) => void) | null = null;
    const clearWatch = vi.fn();
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn(),
        watchPosition: vi.fn((success: (p: GeolocationPosition) => void) => {
          send = success;
          return 7;
        }),
        clearWatch,
      },
    });
    const fix = (north100m: number, t: number) =>
      ({ coords: { latitude: -26.2 + north100m * 0.0009, longitude: 28.04, accuracy: 8 }, timestamp: t }) as GeolocationPosition;
    const fetchMock = mockApi();
    renderApp("/walk-trail");

    await userEvent.click(screen.getByRole("button", { name: /start walk/i }));
    act(() => {
      send!(fix(0, 1_000));
      send!(fix(0.5, 31_000));
      send!(fix(1, 61_000));
    });
    const stats = screen.getByLabelText("Your walk");
    // A straight 100 m walk: distance walked and distance from the start are both ~100 m.
    expect(within(stats).getAllByText(/^(9\d|10\d) m$/)).toHaveLength(2);
    expect(screen.getByText("Walking")).toBeInTheDocument();
    // Your positions are never sent anywhere while recording (no request carries a coordinate).
    const sent = fetchMock.mock.calls.map(([u, init]) => `${String(u)} ${String(init?.body ?? "")}`);
    expect(sent.filter((r) => r.includes("-26.") || r.includes("28.04"))).toEqual([]);

    await userEvent.click(screen.getByRole("button", { name: /^stop$/i }));
    expect(clearWatch).toHaveBeenCalledWith(7);
    expect(screen.getByText(/nothing was saved/i)).toBeInTheDocument();
  });
});

const sessionUser = {
  id: "u1",
  email: "thabo@example.com",
  display_name: "Thabo",
  role: "user",
  email_verified: true,
  mfa_enabled: false,
  mfa_verified: false,
};

describe("accounts", () => {
  it("signs in and shows the account sections", async () => {
    let signedIn = false;
    const fetchMock = mockApi(
      (url) => (url.pathname === "/api/v1/auth/session" ? (signedIn ? { body: sessionUser } : { status: 401, body: { type: "not_authenticated" } }) : undefined),
      (url) => {
        if (url.pathname !== "/api/v1/auth/login") return undefined;
        signedIn = true;
        return { body: { mfa_required: false, mfa_setup_required: false, user: sessionUser } };
      },
      json("/me/saved-places", []),
      json("/me/reports", []),
      json("/me/sessions", [{ id: "s1", created_at: "2026-11-26T08:00:00Z", last_seen_at: new Date().toISOString(), user_agent_summary: "Chrome on Android", ip_prefix: "196.21.x.x", current: true }]),
    );
    renderApp("/account");
    await userEvent.type(await screen.findByLabelText("Email"), "thabo@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "a-long-taxi-ride-home-42");
    await userEvent.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(await screen.findByRole("heading", { level: 1, name: "Hello, Thabo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Saved places" })).toBeInTheDocument();
    expect(await screen.findByText(/Chrome on Android/)).toBeInTheDocument();
    // The CSRF cookie is fetched before the first change, and no token is put in localStorage.
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/api/v1/auth/csrf"))).toBe(true);
    expect(Object.keys(localStorage).filter((k) => /token|session/i.test(k))).toEqual([]);
  });

  it("shows the server's message when sign-in fails", async () => {
    mockApi(
      json("/auth/session", { type: "not_authenticated" }, 401),
      json("/auth/login", { type: "authentication_failed", status: 401, detail: "Invalid email or password." }, 401),
    );
    renderApp("/account");
    await userEvent.type(await screen.findByLabelText("Email"), "thabo@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password-1");
    await userEvent.click(screen.getByRole("button", { name: /^sign in$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
  });

  it("lets a signed-in, confirmed user send a safety report", async () => {
    mockApi(json("/auth/session", sessionUser), json("/reports", { id: "r9", status: "submitted" }, 201));
    renderApp("/report?type=harassment");
    await waitFor(() => expect(screen.queryByText(/safety reports need an account/i)).not.toBeInTheDocument());
    await userEvent.type(screen.getByLabelText("Describe it"), "A driver shouted at passengers near the rank.");
    expect(screen.getByRole("button", { name: /send report/i })).toBeEnabled();
  });

  it("keeps the moderation dashboard closed to passengers", async () => {
    mockApi(json("/auth/session", sessionUser));
    renderApp("/admin");
    expect(await screen.findByText(/for rankup moderators and admins/i)).toBeInTheDocument();
  });
});

describe("fares", () => {
  it("shows official Gautrain fares with peak, off-peak and the source", async () => {
    mockApi(
      json("/fares", [
        {
          id: "t1",
          operator: "Gautrain",
          product: "Pay-As-You-Go single train trip (Gautrain Card)",
          effective_from: "2026-09-01",
          rules: ["Your Gautrain Card needs at least R38 on it to travel."],
          source: { name: "Gautrain official fares sheet", kind: "operator", url: "https://example.org/fares.pdf" },
          stations: ["Sandton", "Rosebank", "Park"],
          fares: [
            { from_label: "Sandton", to_label: "Rosebank", peak: 38, off_peak: 30 },
            { from_label: "Sandton", to_label: "Park", peak: 42, off_peak: 34 },
            { from_label: "Rosebank", to_label: "Park", peak: 38, off_peak: 30 },
          ],
        },
      ]),
    );
    renderApp("/fares");
    expect(await screen.findByRole("heading", { name: "Gautrain" })).toBeInTheDocument();
    // Default trip Park -> Sandton.
    expect(screen.getByText("R42")).toBeInTheDocument();
    expect(screen.getByText("R34")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("To"), "Rosebank");
    expect(screen.getAllByText("R38")[0]).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /gautrain official fares sheet/i })).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("heading", { name: /minibus taxi fares/i })).toBeInTheDocument();
  });
});

describe("taxi fares", () => {
  const taxiFare = {
    id: "f1",
    origin: { id: "noord", name: "Noord Taxi Rank" },
    destination_label: "Sandton",
    amount: 22,
    reported_on: "2026-11-26",
    source: "RankUp team",
    status_label: "Reported – not confirmed. Check with the driver.",
  };

  it("lists reported taxi fares and searches by destination", async () => {
    const fetchMock = mockApi(json("/fares", []), json("/fares/taxi", [taxiFare]));
    renderApp("/fares");
    const list = await screen.findByRole("list", { name: "Taxi fares" });
    expect(within(list).getByText("R22")).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "Noord Taxi Rank" })).toHaveAttribute("href", "/places/noord");
    await userEvent.type(screen.getByLabelText("Where are you going?"), "Sandton");
    await userEvent.click(screen.getByRole("button", { name: /search fares/i }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/fares/taxi?q=Sandton"))).toBe(true));
  });

  it("sends a fare you paid for review", async () => {
    mockApi(
      json("/fares", []),
      json("/fares/taxi", []),
      (url) => (url.pathname === "/api/v1/places/search" ? { body: { count: 1, page: 1, page_size: 50, results: [{ id: "bree", name: "Bree Street Taxi Rank" }] } } : undefined),
    );
    renderApp("/fares");
    await userEvent.click(await screen.findByRole("button", { name: /add a fare you paid/i }));
    await userEvent.type(screen.getByLabelText("From which rank?"), "Bree");
    await userEvent.click(await screen.findByRole("button", { name: "Bree Street Taxi Rank" }));
    await userEvent.type(screen.getByLabelText("To"), "Honeydew");
    await userEvent.type(screen.getByLabelText("Fare (R)"), "23");

    // The POST answer: saved for review.
    mockApi(json("/fares/taxi", { id: "x", review_status: "pending", detail: "Thanks! Our team will check this fare before it's shown to other passengers." }, 201));
    await userEvent.click(screen.getByRole("button", { name: /send fare/i }));
    expect(await screen.findByText(/our team will check this fare/i)).toBeInTheDocument();
  });
});
