import { describe, expect, it } from "vitest";
import { yearLife } from "./year-life";

describe("yearLife", () => {
  it("revalidates the year at the next New Year", () => {
    const now = new Date("2026-12-31T23:00:00Z");
    const life = yearLife(now);

    expect(life.year).toBe(2026);
    expect(life.revalidate).toBe(60 * 60);
    expect(life.expire).toBeGreaterThan(life.revalidate);
  });

  it("shows the new year once it has turned", () => {
    expect(yearLife(new Date("2027-01-01T00:00:01Z")).year).toBe(2027);
  });

  // An expire under 5 minutes would make the year a dynamic hole again.
  it("keeps the cache long enough to stay prerendered right before the turn", () => {
    const life = yearLife(new Date("2026-12-31T23:59:59Z"));

    expect(life.revalidate).toBeGreaterThanOrEqual(60);
    expect(life.expire).toBeGreaterThanOrEqual(5 * 60);
  });
});
