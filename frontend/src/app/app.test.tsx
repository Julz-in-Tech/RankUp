import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { categories, page, place, soweto } from "../test/fixtures";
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
      "Find a Taxi Rank",
      "Taxi Routes",
      "Hand Signal Guide",
      "Transport Safety",
      "E-hailing Information",
      "Help & FAQ",
      "My Account",
    ]) {
      expect(within(nav).getByRole("link", { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: /emergency/i })).toHaveAttribute("href", "/safety#emergency");
  });

  it("navigates to a section", async () => {
    mockApi();
    renderApp("/");
    await userEvent.click(within(screen.getAllByRole("navigation", { name: "Main" })[0]!).getByRole("link", { name: "Hand Signal Guide" }));
    expect(screen.getByRole("heading", { level: 1, name: "How to stop a taxi" })).toBeInTheDocument();
    expect(screen.getByText(/always confirm the destination with the driver/i)).toBeInTheDocument();
  });

  it("shows a friendly page for unknown URLs", () => {
    mockApi();
    renderApp("/no-such-page");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });
});

describe("home page", () => {
  it("does NOT ask for location until the user taps the button", async () => {
    mockApi(api.categories);
    const getPosition = mockGeolocation({ lat: -26.2, lng: 28.04 });
    renderApp("/");
    expect(screen.getByRole("heading", { name: /where are you going today/i })).toBeInTheDocument();
    expect(getPosition).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: /use my current location/i }));
    expect(getPosition).toHaveBeenCalledTimes(1);
    // With a location, the app moves to Nearby Transport.
    expect(await screen.findByRole("heading", { level: 1, name: "Nearby transport" })).toBeInTheDocument();
  });

  it("explains what to do when location is denied", async () => {
    mockApi();
    mockGeolocation("denied");
    renderApp("/");
    await userEvent.click(screen.getByRole("button", { name: /use my current location/i }));
    expect(screen.getByText(/location is off\. search for a place instead/i)).toBeInTheDocument();
  });

  it("searching an area remembers it on this device and opens Nearby", async () => {
    const fetchMock = mockApi(api.areas, api.categories, (url) =>
      url.pathname === "/api/v1/places/nearby" ? { body: page([place()]) } : undefined,
    );
    renderApp("/");
    await userEvent.type(screen.getByRole("combobox", { name: /search for a suburb/i }), "Sow");
    await userEvent.click(await screen.findByRole("option", { name: /soweto/i }));

    expect(await screen.findByRole("heading", { level: 1, name: "Nearby transport" })).toBeInTheDocument();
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

  it("lists places from the API with distance, verification and the TEST DATA label", async () => {
    mockApi(api.areas, api.categories, (url) =>
      url.pathname === "/api/v1/places/nearby" ? { body: page([place()]) } : undefined,
    );
    renderApp("/nearby");
    await chooseSoweto();

    const card = (await screen.findByRole("heading", { name: "Test Taxi Rank A (TEST DATA)" })).closest("article")!;
    expect(within(card).getByText("640 m")).toBeInTheDocument();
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
    await userEvent.click(await screen.findByRole("button", { name: "Bus stop" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/radius_m=10000&categories=bus_stop/), expect.anything()),
    );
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

describe("help and safety", () => {
  it("answers common questions for newcomers", async () => {
    mockApi();
    renderApp("/help");
    expect(screen.getByRole("heading", { level: 1, name: "Help & FAQ" })).toBeInTheDocument();
    await userEvent.click(screen.getByText("Do I need a travel card for taxis?"));
    expect(screen.getByText(/only take cash/i)).toBeVisible();
  });

  it("shows safety tips next to the emergency guidance", () => {
    mockApi();
    renderApp("/safety");
    expect(screen.getByRole("heading", { name: "Safety tips" })).toBeInTheDocument();
    expect(screen.getByText(/confirm the destination with the driver/i)).toBeInTheDocument();
    expect(screen.getByText(/RankUp is not an emergency service/i)).toBeInTheDocument();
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

  it("shows a not-found message for a missing place", async () => {
    mockApi();
    renderApp("/places/missing");
    expect(await screen.findByText("We couldn't find this place")).toBeInTheDocument();
  });
});
