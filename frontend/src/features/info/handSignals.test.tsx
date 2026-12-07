import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { HAND_SIGNALS } from "./handSignals";
import { SignalGuidePage } from "./InfoPages";

describe("taxi hand signs (feature 05)", () => {
  it("every sign says where it is used and names a source with a link", () => {
    expect(HAND_SIGNALS.length).toBeGreaterThan(0);
    for (const signal of HAND_SIGNALS) {
      expect(signal.where.trim()).not.toBe("");
      expect(signal.how.trim()).not.toBe("");
      expect(signal.imageLabel.trim()).not.toBe("");
      expect(signal.sources.length).toBeGreaterThan(0);
      for (const source of signal.sources) {
        expect(source.url).toMatch(/^https:\/\//);
        expect(source.publisher.trim()).not.toBe("");
        expect(source.published.trim()).not.toBe("");
      }
    }
  });

  it("shows each sign with its place, the 'not checked' label and its source link", () => {
    render(
      <MemoryRouter>
        <SignalGuidePage />
      </MemoryRouter>,
    );
    const list = screen.getByRole("heading", { name: /signs reported in gauteng/i }).closest("section")!;
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(HAND_SIGNALS.length);
    HAND_SIGNALS.forEach((signal, i) => {
      const item = items[i]!;
      expect(within(item).getByText(signal.destination)).toBeInTheDocument();
      expect(within(item).getByRole("img", { name: signal.imageLabel })).toBeInTheDocument();
      expect(within(item).getByText(`Used in ${signal.where}`)).toBeInTheDocument();
      expect(within(item).getByText(/reported – not checked by rankup/i)).toBeInTheDocument();
      const links = within(item).getAllByRole("link");
      expect(links.map((a) => a.getAttribute("href"))).toEqual(signal.sources.map((s) => s.url));
      links.forEach((a) => expect(a).toHaveAttribute("rel", "noopener noreferrer"));
    });
  });

  it("leaves out signs no source could confirm", () => {
    const names = HAND_SIGNALS.map((s) => s.destination.toLowerCase()).join(" ");
    for (const unconfirmed of ["train", "mall", "t-junction", "sebenza"]) expect(names).not.toContain(unconfirmed);
  });
});
