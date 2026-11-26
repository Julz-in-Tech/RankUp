import { describe, expect, it } from "vitest";

import { isGautrainPeak } from "./FaresPage";

describe("Gautrain peak times", () => {
  const at = (iso: string) => new Date(iso);
  it("follows the operator's published windows", () => {
    expect(isGautrainPeak(at("2026-11-25T07:00:00"))).toBe(true); // Wednesday morning rush
    expect(isGautrainPeak(at("2026-11-25T08:30:00"))).toBe(false); // off-peak starts 08:30
    expect(isGautrainPeak(at("2026-11-25T12:00:00"))).toBe(false);
    expect(isGautrainPeak(at("2026-11-25T17:00:00"))).toBe(true);
    expect(isGautrainPeak(at("2026-11-25T19:00:00"))).toBe(false);
    expect(isGautrainPeak(at("2026-11-28T12:00:00"))).toBe(true); // Saturday: peak all day
  });
});
