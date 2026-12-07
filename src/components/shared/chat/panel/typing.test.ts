import { describe, expect, it } from "vitest";
import { typeRateFor } from "./typing";

describe("typeRateFor", () => {
  it("types a short reply at reading speed", () => {
    expect(typeRateFor(40)).toBe(70);
  });

  it("speeds up so a long backlog is typed within four seconds", () => {
    expect(typeRateFor(600)).toBe(150);
  });
});
