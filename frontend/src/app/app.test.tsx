import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { categories, page, place, soweto, walk } from "../test/fixtures";
import { mockApi, mockGeolocation, renderApp } from "../test/utils";

const api = {
  categories: (url: URL) => (url.pathname === "/api/v1/categories" ? { body: categories } : undefined),
  areas: (url: URL) => (url.pathname === "/api/v1/areas/search" ? { body: [soweto] } : undefined),
};

describe("navigation", () => {
  it("shows the logo, every main section and the emergency link", () => {
    mockApi();
    renderApp("/");
    expect(screen.getAllByRole("link", { name: /rankup home/i })[0]).toBeInTheDocument();
    const nav = screen.getAllByRole("navigation", { name: "Main" })[0]!;
    for (const label of [
      "Home",
      "Nearby Transport",
      "Taxi Ranks",
      "Taxi Routes",
      "Stop a Taxi",
      "Fares",
      "Walk Trail",
      "E-hailing",
      "Help & FAQ",
      "Safety Centre",
      "Live Alerts",
      "Emergency Information",
      "My Account",
    ]) {
      expect(within(nav).getByRole("link", { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: /^emergency$/i })).toHaveAttribute("href", "/emergency");
  });

  it("navigates to a section", async () => {
    mockApi();
    renderApp("/");
    await userEvent.click(within(screen.getAllByRole("navigation", { name: "Main" })[0]!).getByRole("link", { name: "Stop a Taxi" }));
    expect(screen.getByRole("heading", { level: 1, name: "Stop the right taxi." })).toBeInTheDocument();
    expect(screen.getByText(/always confirm your destination with the driver/i)).toBeInTheDocument();
  });

  it("lets you hide and show the desktop sidebar, and remembers the choice", async () => {
    mockApi();
    renderApp("/");
    await userEvent.click(screen.getByRole("button", { name: "Hide sidebar" }));
    expect(screen.queryByRole("button", { name: "Hide sidebar" })).not.toBeInTheDocument();
    expect(localStorage.getItem("rankup.sidebarOpen")).toBe("false");

    await userEvent.click(screen.getByRole("button", { name: "Show sidebar" }));
    expect(screen.getByRole("button", { name: "Hide sidebar" })).toBeInTheDocument();
    expect(localStorage.getItem("rankup.sidebarOpen")).toBe("true");
  });

  it("shows a friendly page for unknown URLs", () => {
    mockApi();
    renderApp("/no-such-page");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });
});

describe("home page (map)", () => {
  const ranksApi = (url: URL) =>
    url.pathname === "/api/v1/places/nearby" ? { body: page([place({ name: "Bree Street Taxi Rank" })]) } : undefined;
  const mapStatus = () => screen.getByRole("status", { name: "Map status" });

  it("finds you as soon as it opens and shows the ranks around you, with the options bar", async () => {
    const fetchMock = mockApi(api.categories, ranksApi);
    const getPosition = mockGeolocation({ lat: -26.2, lng: 28.04 });
    renderApp("/");
    expect(screen.getByTestId("map")).toBeInTheDocument();
    // Decision D22: the home map asks for the position straight away, with high accuracy.
    expect(getPosition).toHaveBeenCalledTimes(1);
    expect(getPosition.mock.calls[0]?.[2]).toMatchObject({ enableHighAccuracy: true, maximumAge: 0 });
    await waitFor(() => expect(mapStatus()).toHaveTextContent(/1 taxi rank within 10 km of you/i));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/api/v1/places/nearby?lat=-26.2&lng=28.04"), expect.anything()),
    );
    // Tablet/desktop: a row of option pills over the map.
    const options = screen.getByRole("navigation", { name: "Options" });
    for (const label of ["Taxi Ranks", "Nearby Transport", "Walk Trail", "Live Alerts", "E-hailing"]) {
      expect(within(options).getByRole("link", { name: label })).toBeInTheDocument();
    }
    // Phone: four tabs, the same on every page; everything else is under Services.
    const bottomBar = screen.getAllByRole("navigation", { name: "Main" }).at(-1)!;
    expect(within(bottomBar).getAllByRole("link").map((a) => a.textContent)).toEqual(["Home", "Services", "Alerts", "Account"]);
    expect(within(bottomBar).queryByRole("button", { name: "More" })).not.toBeInTheDocument();
  });

  it("Services shows every feature as a tile, without the bottom-bar tabs", async () => {
    mockApi();
    renderApp("/services");
    expect(await screen.findByRole("heading", { name: "Services" })).toBeInTheDocument();
    const main = screen.getByRole("main");
    for (const [label, href] of [["Ranks", "/ranks"], ["Stop a Taxi", "/signals"], ["Fares", "/fares"], ["Walk Trail", "/walk-trail"], ["Safety", "/safety"]]) {
      expect(within(main).getByRole("link", { name: label })).toHaveAttribute("href", href);
    }
    for (const tab of ["Home", "Account", "Emergency"]) expect(within(main).queryByRole("link", { name: tab })).not.toBeInTheDocument();
  });

  it("shows live alerts on the map like Waze, with a Report button", async () => {
    const alert = {
      id: "a1",
      alert_type: "police",
      alert_type_label: "Police or roadblock ahead",
      location: { lat: -26.2, lng: 28.04 },
      reported_at: new Date().toISOString(),
      last_confirmed_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 3600_000).toISOString(),
      still_there_count: 2,
      gone_count: 0,
      status_label: "Reported by the community – not confirmed",
      distance_m: 300,
    };
    const fetchMock = mockApi(api.categories, ranksApi, (url) => (url.pathname === "/api/v1/alerts" ? { body: [alert] } : undefined));
    mockGeolocation({ lat: -26.2, lng: 28.04 });
    renderApp("/");
    await waitFor(() => expect(mapStatus()).toHaveTextContent(/1 live alert/i));
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/api/v1/alerts?lat=-26.2&lng=28.04"), expect.anything());
    expect(screen.getByRole("link", { name: /^report$/i })).toHaveAttribute("href", "/alerts");
  });

  it("falls back to Johannesburg CBD with a friendly message when location is denied", async () => {
    mockApi(api.categories, ranksApi);
    mockGeolocation("denied");
    renderApp("/");
    expect(await screen.findByText(/location is off\. search for a place instead/i)).toBeInTheDocument();
    await waitFor(() => expect(mapStatus()).toHaveTextContent(/1 taxi rank within 10 km of Johannesburg CBD/i));
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  describe("location and requests on open (performance fix 1)", () => {
    const CBD = "lat=-26.2041&lng=28.0473";
    const ME = "lat=-26.1&lng=28.05";

    /** Geolocation that answers only when the test says so, like a phone still searching. */
    function slowGeolocation() {
      const pending: { ok: PositionCallback; fail?: PositionErrorCallback | null }[] = [];
      const getCurrentPosition = vi.fn((ok: PositionCallback, fail?: PositionErrorCallback | null) => {
        pending.push({ ok, fail });
      });
      Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition }, configurable: true });
      const next = () => {
        const call = pending.shift();
        if (!call) throw new Error("no location request is waiting");
        return call;
      };
      return {
        getCurrentPosition,
        succeed: (lat: number, lng: number) =>
          act(() => next().ok({ coords: { latitude: lat, longitude: lng, accuracy: 20 } } as GeolocationPosition)),
        fail: (code: 1 | 2 | 3) =>
          act(() =>
            next().fail?.({ code, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: "" } as GeolocationPositionError),
          ),
      };
    }

    /** The ranks API holds its answer until `release()`, so the loading state can be checked. */
    function heldRanks() {
      let release: () => void = () => undefined;
      let gate = new Promise<void>((resolve) => (release = resolve));
      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(String(input), "http://localhost");
        if (url.pathname === "/api/v1/places/nearby") {
          await gate;
          return Response.json(page([place({ name: "Bree Street Taxi Rank" })]));
        }
        if (url.pathname === "/api/v1/alerts") return Response.json([]);
        if (url.pathname === "/api/v1/categories") return Response.json(categories);
        return Response.json({ type: "not_found", status: 404 }, { status: 404 });
      });
      vi.stubGlobal("fetch", fetchMock);
      const calls = (path: string, where?: string) =>
        fetchMock.mock.calls.filter(([input]) => String(input).includes(path) && (!where || String(input).includes(where))).length;
      return {
        fetchMock,
        calls,
        release: () => {
          release();
          gate = Promise.resolve();
        },
      };
    }

    it("asks for nothing while GPS is searching, then loads ranks and alerts once, for where you are", async () => {
      const api = heldRanks();
      const gps = slowGeolocation();
      renderApp("/");
      expect(gps.getCurrentPosition).toHaveBeenCalledTimes(1);
      expect(mapStatus()).toHaveTextContent(/finding where you are/i);
      // Still searching: no CBD ranks or alerts are requested.
      await new Promise((r) => setTimeout(r, 50));
      expect(api.calls("/places/nearby")).toBe(0);
      expect(api.calls("/alerts")).toBe(0);

      await gps.succeed(-26.1, 28.05);
      // Loading: the status names the right place and claims no ranks yet.
      await waitFor(() => expect(mapStatus()).toHaveTextContent(/finding taxi ranks near you/i));
      expect(mapStatus()).not.toHaveTextContent(/within 10 km/i);

      api.release();
      await waitFor(() => expect(mapStatus()).toHaveTextContent(/1 taxi rank within 10 km of you/i));
      expect(api.calls("/places/nearby")).toBe(1);
      expect(api.calls("/places/nearby", ME)).toBe(1);
      expect(api.calls("/places/nearby", CBD)).toBe(0);
      expect(api.calls("/alerts")).toBe(1);
      expect(api.calls("/alerts", ME)).toBe(1);
    });

    it("falls back to the CBD once when location is denied", async () => {
      const api = heldRanks();
      api.release();
      const gps = slowGeolocation();
      renderApp("/");
      await gps.fail(1);
      expect(await screen.findByText(/location is off\. search for a place instead/i)).toBeInTheDocument();
      await waitFor(() => expect(mapStatus()).toHaveTextContent(/1 taxi rank within 10 km of Johannesburg CBD/i));
      expect(api.calls("/places/nearby")).toBe(1);
      expect(api.calls("/places/nearby", CBD)).toBe(1);
      expect(api.calls("/alerts", CBD)).toBe(1);
    });

    it("falls back to the CBD when GPS times out", async () => {
      const api = heldRanks();
      api.release();
      const gps = slowGeolocation();
      renderApp("/");
      await gps.fail(3);
      expect(await screen.findByText(/couldn't find your location right now/i)).toBeInTheDocument();
      await waitFor(() => expect(mapStatus()).toHaveTextContent(/1 taxi rank within 10 km of Johannesburg CBD/i));
      expect(api.calls("/places/nearby", CBD)).toBe(1);
      expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
    });

    it("Try again keeps the CBD ranks while searching, then switches to where you are without asking for the CBD twice", async () => {
      const api = heldRanks();
      api.release();
      const gps = slowGeolocation();
      renderApp("/");
      await gps.fail(1);
      await waitFor(() => expect(mapStatus()).toHaveTextContent(/within 10 km of Johannesburg CBD/i));

      await userEvent.click(screen.getByRole("button", { name: /try again/i }));
      expect(gps.getCurrentPosition).toHaveBeenCalledTimes(2);
      // Still searching: the CBD ranks stay, correctly labelled.
      expect(mapStatus()).toHaveTextContent(/1 taxi rank within 10 km of Johannesburg CBD/i);

      await gps.succeed(-26.1, 28.05);
      await waitFor(() => expect(mapStatus()).toHaveTextContent(/1 taxi rank within 10 km of you/i));
      expect(api.calls("/places/nearby", CBD)).toBe(1);
      expect(api.calls("/places/nearby", ME)).toBe(1);
    });

    it("a new fix a few metres away moves only the pin: no new requests", async () => {
      const api = heldRanks();
      api.release();
      const gps = slowGeolocation();
      renderApp("/");
      await gps.succeed(-26.1, 28.05);
      await waitFor(() => expect(mapStatus()).toHaveTextContent(/1 taxi rank within 10 km of you/i));

      // "Find me" again, about 10 m further: same place as far as the ranks are concerned.
      await userEvent.click(screen.getByRole("button", { name: "Find me" }));
      expect(gps.getCurrentPosition).toHaveBeenCalledTimes(2);
      await gps.succeed(-26.1001, 28.05);
      await new Promise((r) => setTimeout(r, 50));
      expect(api.calls("/places/nearby")).toBe(1);
      expect(api.calls("/alerts")).toBe(1);
    });
  });

  it("searching an area moves the map there and remembers it on this device", async () => {
    const fetchMock = mockApi(api.areas, api.categories, ranksApi);
    renderApp("/");
    await userEvent.type(screen.getByRole("combobox", { name: /search for a suburb/i }), "Sow");
    await userEvent.click(await screen.findByRole("option", { name: /soweto/i }));

    await waitFor(() => expect(mapStatus()).toHaveTextContent(/taxi ranks? within 10 km of Soweto/i));
    expect(JSON.parse(localStorage.getItem("rankup.recentSearches")!)).toEqual([{ id: "area-soweto", name: "Soweto" }]);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/api/v1/places/nearby?lat=-26.2485&lng=27.854"), expect.anything()),
    );
  });
});

describe("nearby transport", () => {
  async function chooseSoweto() {
    await userEvent.type(screen.getByRole("combobox", { name: /search for a suburb/i }), "Sow");
    await userEvent.click(await screen.findByRole("option", { name: /soweto/i }));
  }

  it("asks for a starting point first", () => {
    mockApi(api.categories);
    renderApp("/nearby");
    expect(screen.getByText("Choose where to start")).toBeInTheDocument();
  });

  it("shows the street address of your location so you can check it", async () => {
    mockGeolocation({ lat: -26.2041, lng: 28.0473 });
    const fetchMock = mockApi(api.categories, (url) => {
      if (url.pathname === "/api/v1/places/nearby") return { body: page([]) };
      return url.pathname === "/api/v1/geocode/reverse"
        ? { body: { label: "Von Weilligh Street, Newtown, Johannesburg", attribution: "Address: © OpenStreetMap contributors" } }
        : undefined;
    });
    renderApp("/nearby");
    await userEvent.click(screen.getByRole("button", { name: /use my location/i }));
    expect(await screen.findByText("Von Weilligh Street, Newtown, Johannesburg")).toBeInTheDocument();
    expect(screen.getByText(/you're near/i)).toBeInTheDocument();
    // The lookup goes to OUR backend, never straight to a third party.
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/^\/api\/v1\/geocode\/reverse\?lat=-26\.2041&lng=28\.0473/), expect.anything());
  });

  it("lists places from the API with distance, verification and the TEST DATA label", async () => {
    mockApi(api.areas, api.categories, (url) =>
      url.pathname === "/api/v1/places/nearby" ? { body: page([place()]) } : undefined,
    );
    renderApp("/nearby");
    await chooseSoweto();

    const card = (await screen.findByRole("heading", { name: "Test Taxi Rank A (TEST DATA)" })).closest("article")!;
    expect(within(card).getByText("640 m away")).toBeInTheDocument();
    expect(within(card).getByText("Verified by RankUp")).toBeInTheDocument();
    expect(within(card).getByText(/test data/i, { selector: "span" })).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /directions/i })).toHaveAttribute("target", "_blank");
    expect(screen.getByText("1 place found")).toBeInTheDocument();
  });

  it("sends the chosen distance and transport type to the API", async () => {
    const fetchMock = mockApi(api.areas, api.categories, (url) =>
      url.pathname === "/api/v1/places/nearby" ? { body: page([]) } : undefined,
    );
    renderApp("/nearby");
    await chooseSoweto();
    await userEvent.click(screen.getByRole("button", { name: "10 km" }));
    await userEvent.click(await screen.findByRole("button", { name: "Bus" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/radius_m=10000&categories=bus_stop/), expect.anything()),
    );
    expect(screen.getByRole("button", { name: "Bus" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "10 km" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows an empty state when nothing is nearby", async () => {
    mockApi(api.areas, api.categories, (url) =>
      url.pathname === "/api/v1/places/nearby" ? { body: page([]) } : undefined,
    );
    renderApp("/nearby");
    await chooseSoweto();
    expect(await screen.findByText("Nothing found here yet")).toBeInTheDocument();
  });

  it("shows an error with a retry button when the API fails", async () => {
    mockApi(api.areas, api.categories, (url) =>
      url.pathname === "/api/v1/places/nearby" ? { status: 500, body: { type: "server_error" } } : undefined,
    );
    renderApp("/nearby");
    await chooseSoweto();
    expect(await screen.findByRole("alert")).toHaveTextContent(/something went wrong on our side/i);
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});

describe("assistant chat", () => {
  it("answers a question with links to the ranks it mentions", async () => {
    const fetchMock = mockApi((url) =>
      url.pathname === "/api/v1/assistant/chat"
        ? {
            body: {
              reply: "Taxis to Rosebank leave from Bree Street Taxi Rank and Noord Taxi Rank. This hasn't been confirmed yet.",
              places: [
                { id: "bree", name: "Bree Street Taxi Rank" },
                { id: "noord", name: "Noord Taxi Rank" },
              ],
            },
          }
        : undefined,
    );
    renderApp("/");
    await userEvent.click(screen.getByRole("button", { name: /ask rankup/i }));
    const chat = screen.getByRole("dialog", { name: /ask rankup/i });
    expect(within(chat).getByText(/confirm the destination with the driver/i)).toBeInTheDocument();

    await userEvent.click(within(chat).getByRole("button", { name: "Where can I catch a taxi to Rosebank?" }));
    expect(await within(chat).findByText(/leave from Bree Street Taxi Rank/)).toBeInTheDocument();
    expect(within(chat).getByRole("link", { name: "Bree Street Taxi Rank" })).toHaveAttribute("href", "/places/bree");

    // fetch(url, init): the mock is typed with the URL only, so read the init argument explicitly.
    const [, init] = fetchMock.mock.calls.find(([u]) => String(u).includes("/assistant/chat")) as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      messages: [{ role: "user", content: "Where can I catch a taxi to Rosebank?" }],
    });
  });

  it("says messages stay on RankUp in no-AI mode, and that they go to Claude in AI mode", async () => {
    let mode = "basic";
    mockApi((url) => (url.pathname === "/api/v1/assistant/status" ? { body: { mode } } : undefined));
    const first = renderApp("/");
    await userEvent.click(screen.getByRole("button", { name: /ask rankup/i }));
    expect(await screen.findByText(/your messages stay on RankUp/i)).toBeInTheDocument();
    expect(screen.queryByText(/Anthropic/)).not.toBeInTheDocument();
    first.unmount();

    mode = "ai";
    renderApp("/");
    await userEvent.click(screen.getByRole("button", { name: /ask rankup/i }));
    expect(await screen.findByText(/sent to Anthropic's Claude/i)).toBeInTheDocument();
  });

  it("shows a friendly message when the assistant can't answer", async () => {
    mockApi((url) =>
      url.pathname === "/api/v1/assistant/chat"
        ? { status: 503, body: { type: "assistant_unavailable", status: 503, detail: "The assistant isn't available right now. Try again in a moment." } }
        : undefined,
    );
    renderApp("/");
    await userEvent.click(screen.getByRole("button", { name: /ask rankup/i }));
    await userEvent.type(screen.getByRole("textbox", { name: /your question/i }), "Hello{Enter}");
    expect(await screen.findByText(/isn't available right now/i)).toBeInTheDocument();
  });
});

describe("offline", () => {
  it("tells the user when the connection drops and when it comes back", async () => {
    mockApi();
    renderApp("/");
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    act(() => void window.dispatchEvent(new Event("offline")));
    expect(await screen.findByText(/you're offline/i)).toBeInTheDocument();

    online.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event("online")));
    await waitFor(() => expect(screen.queryByText(/you're offline/i)).not.toBeInTheDocument());
  });
});

describe("help and safety", () => {
  it("answers common questions for newcomers", async () => {
    mockApi();
    renderApp("/help");
    expect(screen.getByRole("heading", { level: 1, name: "How can we help?" })).toBeInTheDocument();
    await userEvent.click(screen.getByText("Can I pay with cash?"));
    expect(screen.getByText(/only take cash/i)).toBeVisible();
  });

  it("filters questions by search words and by topic", async () => {
    mockApi();
    renderApp("/help");
    await userEvent.type(screen.getByRole("searchbox", { name: "Search questions" }), "timetable");
    expect(screen.getByText("Are there timetables?")).toBeInTheDocument();
    expect(screen.queryByText("Can I pay with cash?")).not.toBeInTheDocument();

    await userEvent.clear(screen.getByRole("searchbox", { name: "Search questions" }));
    await userEvent.click(screen.getByRole("button", { name: "Payment" }));
    expect(screen.getByText("Can I pay with cash?")).toBeInTheDocument();
    expect(screen.queryByText("Are there timetables?")).not.toBeInTheDocument();
  });

  it("shows safety tips and a way to the emergency information", () => {
    mockApi();
    renderApp("/safety");
    expect(screen.getByRole("heading", { level: 1, name: "Your safety matters." })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Safety tips" })).toBeInTheDocument();
    expect(screen.getByText(/confirm the destination with the driver/i)).toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(within(main).getByRole("link", { name: /emergency information/i })).toHaveAttribute("href", "/emergency");
  });

  it("emergency page says plainly that RankUp is not an emergency service and never invents numbers", () => {
    mockApi();
    renderApp("/emergency");
    expect(screen.getByRole("heading", { level: 1, name: "Emergency information" })).toBeInTheDocument();
    expect(screen.getByText(/RankUp is not an emergency service/i)).toBeInTheDocument();
    // No phone numbers until they're verified (features/07).
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
  });
});

describe("place detail", () => {
  it("shows verification details and never invents routes", async () => {
    mockApi((url) =>
      url.pathname === "/api/v1/places/p1"
        ? { body: { ...place(), description: "", operating_hours: null, contact_phone: "", website: "" } }
        : undefined,
    );
    renderApp("/places/p1");
    expect(await screen.findByRole("heading", { level: 1, name: "Test Taxi Rank A (TEST DATA)" })).toBeInTheDocument();
    expect(screen.getByText("RankUp development test data")).toBeInTheDocument();
    expect(screen.getByText(/haven't verified the routes from this rank yet/i)).toBeInTheDocument();
  });

  it("explains when a place hasn't been mapped yet, with no directions or map", async () => {
    mockApi((url) =>
      url.pathname === "/api/v1/places/p1"
        ? {
            body: {
              ...place({ name: "Unmapped Rank", location: null, distance_m: null }),
              description: "",
              operating_hours: null,
              contact_phone: "",
              website: "",
            },
          }
        : undefined,
    );
    renderApp("/places/p1");
    expect(await screen.findByRole("heading", { level: 1, name: "Unmapped Rank" })).toBeInTheDocument();
    expect(screen.getByText(/haven't mapped where this rank is yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /get directions/i })).not.toBeInTheDocument();
  });

  it("plans a walking route and guides you turn by turn until you arrive", async () => {
    // GPS: one-off position for planning, then a stream of positions while walking.
    let emit: PositionCallback = () => undefined;
    const fix = (p: { lat: number; lng: number }) =>
      ({ coords: { latitude: p.lat, longitude: p.lng, accuracy: 10 } }) as GeolocationPosition;
    const clearWatch = vi.fn();
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) => success(fix(walk.A)),
        watchPosition: (success: PositionCallback) => {
          emit = success;
          return 7;
        },
        clearWatch,
      },
    });
    mockApi((url) => {
      if (url.pathname === "/api/v1/places/p1") {
        return { body: { ...place({ location: walk.C }), description: "", operating_hours: null, contact_phone: "", website: "" } };
      }
      return url.pathname === "/api/v1/directions/walking" ? { body: walk.route } : undefined;
    });

    renderApp("/places/p1");
    await userEvent.click(await screen.findByRole("button", { name: /show walking route/i }));
    expect(await screen.findByText("Turn right onto Plein Street")).toBeInTheDocument();
    expect(screen.getByText(/about 7 min on foot, from your location/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /start walking/i }));
    await act(async () => emit(fix(walk.A)));
    expect(await screen.findByText(/^In \d+ m$/)).toBeInTheDocument();
    expect(screen.getByText("Turn right onto Plein Street", { selector: "p" })).toBeInTheDocument();

    await act(async () => emit(fix(walk.B)));
    expect(await screen.findByText("You have arrived", { selector: "p" })).toBeInTheDocument();

    await act(async () => emit(fix(walk.C)));
    expect(await screen.findByText(/you've arrived at/i)).toBeInTheDocument();
    expect(clearWatch).toHaveBeenCalledWith(7); // tracking stops on arrival
  });

  it("shows a not-found message for a missing place", async () => {
    mockApi();
    renderApp("/places/missing");
    expect(await screen.findByText("We couldn't find this place")).toBeInTheDocument();
  });
});
