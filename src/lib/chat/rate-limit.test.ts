import { describe, expect, it } from "vitest";
import { createRateLimit } from "./rate-limit";

describe("createRateLimit", () => {
  it("lets an address send up to the limit, then refuses until the window passes", () => {
    const allow = createRateLimit({ limit: 3, windowMs: 1000 });

    expect([0, 10, 20].map((now) => allow("a", now))).toEqual([true, true, true]);
    expect(allow("a", 500)).toBe(false);
    expect(allow("a", 1005)).toBe(true);
  });

  it("counts each address on its own", () => {
    const allow = createRateLimit({ limit: 1, windowMs: 1000 });

    expect(allow("a", 0)).toBe(true);
    expect(allow("b", 0)).toBe(true);
    expect(allow("a", 1)).toBe(false);
  });
});
