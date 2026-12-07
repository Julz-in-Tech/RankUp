import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { HAND_SIGNALS } from "./handSignals";
import { SignalGuidePage } from "./InfoPages";

describe("taxi hand signs (feature 05)", () => {
  it("every sign says where it is used and keeps a source in the code", () => {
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

  it("shows each sign with its picture and the place it's used", () => {
    render(
      <MemoryRouter>
        <SignalGuidePage />
      </MemoryRouter>,
    );
    const list = screen.getByRole("heading", { name: /^hand signs$/i }).closest("section")!;
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(HAND_SIGNALS.length);
    HAND_SIGNALS.forEach((signal, i) => {
      const item = items[i]!;
      expect(within(item).getByText(signal.destination)).toBeInTheDocument();
      expect(within(item).getByRole("img", { name: signal.imageLabel })).toBeInTheDocument();
      expect(within(item).getByText(`Used in ${signal.where}`)).toBeInTheDocument();
    });
  });

  it("leaves out signs no source could confirm", () => {
    const names = HAND_SIGNALS.map((s) => s.destination.toLowerCase()).join(" ");
    for (const unconfirmed of ["train", "mall", "t-junction", "sebenza"]) expect(names).not.toContain(unconfirmed);
  });
});
