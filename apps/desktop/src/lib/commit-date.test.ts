import { describe, expect, it } from "vitest";
import { formatDualCalendarDate } from "./commit-date";

describe("formatDualCalendarDate", () => {
  it("returns both Gregorian and Jalali for a valid ISO timestamp", () => {
    const result = formatDualCalendarDate("2026-03-21T12:00:00.000Z");
    expect(result.gregorian).toMatch(/2026/);
    expect(result.jalali.length).toBeGreaterThan(0);
    expect(result.compact).toContain("·");
    expect(result.detail).toContain("·");
  });

  it("passes through invalid values", () => {
    expect(formatDualCalendarDate("not-a-date").gregorian).toBe("not-a-date");
  });
});
