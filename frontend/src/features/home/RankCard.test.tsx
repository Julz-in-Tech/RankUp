import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { makeQueryClient, Providers } from "../../app/Providers";
import { categories, place } from "../../test/fixtures";
import { mockApi } from "../../test/utils";
import { RankCard } from "./RankCard";

function renderCard(p = place()) {
  const client = makeQueryClient();
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } });
  const onClose = vi.fn();
  render(
    <Providers client={client}>
      <MemoryRouter>
        <RankCard place={p} onClose={onClose} />
      </MemoryRouter>
    </Providers>,
  );
  return onClose;
}

const fare = (destination: string, amount: number) => ({
  id: `f-${destination}`,
  origin: { id: "p1", name: "Test Taxi Rank A (TEST DATA)" },
  destination_label: destination,
  amount,
  reported_on: "2026-11-26",
  source: "Test source",
  status_label: "Reported – not confirmed. Check with the driver.",
});

describe("rank card on the home map", () => {
  it("lists where taxis go from this rank, with the fare, and asks for this rank only", async () => {
    const fetchMock = mockApi((url) =>
      url.pathname === "/api/v1/fares/taxi" ? { body: [fare("Test Destination A", 22), fare("Test Destination B", 50)] } : undefined,
    );
    renderCard();
    const list = await screen.findByRole("list", { name: /where taxis go from here/i });
    const rows = within(list).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toEqual(["Test Destination AR22", "Test Destination BR50"]);
    expect(screen.getByText(/reported fares\. check with the driver/i)).toBeInTheDocument();
    const asked = new URL(String(fetchMock.mock.calls[0]![0]), "http://localhost");
    expect(asked.searchParams.get("origin_place_id")).toBe("p1");
    expect(screen.getByRole("link", { name: /walk there/i })).toHaveAttribute("href", "/places/p1");
  });

  it("says so when a rank has no fares yet", async () => {
    mockApi((url) => (url.pathname === "/api/v1/fares/taxi" ? { body: [] } : undefined));
    renderCard();
    expect(await screen.findByText(/no fares yet/i)).toBeInTheDocument();
  });

  it("does not ask for fares for places that aren't taxi ranks", () => {
    const fetchMock = mockApi();
    renderCard(place({ category: categories[1]! }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByText(/no fares yet/i)).not.toBeInTheDocument();
  });
});
