import { describe, expect, it } from "vitest";
import { parseDateInput, toDateOnlyString, startOfDay } from "@/lib/utils";

describe("date normalization helpers", () => {
  it("parses YYYY-MM-DD input as a local calendar date", () => {
    const parsed = parseDateInput("2026-06-29");
    expect(parsed).not.toBeNull();
    expect(toDateOnlyString(parsed!)).toBe("2026-06-29");
  });

  it("keeps the day unchanged when converting a date to a date-only key", () => {
    const date = new Date(2026, 5, 29, 23, 30, 0);
    expect(toDateOnlyString(date)).toBe("2026-06-29");
  });

  it("returns the start of the day in local time", () => {
    const date = new Date(2026, 5, 29, 23, 30, 0);
    const start = startOfDay(date);
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(5);
    expect(start.getDate()).toBe(29);
    expect(start.getHours()).toBe(0);
    expect(start.getMinutes()).toBe(0);
  });
});
