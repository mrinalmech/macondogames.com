import { describe, expect, it } from "vitest";
import { typeRateFor, typeStep } from "./typing";

describe("typeStep", () => {
  it("types as many characters as it is given", () => {
    expect(typeStep("Press kit is at /press", 0, 5)).toEqual({ count: 5, pause: false });
  });

  it("stops at the end of a sentence when more follows, to pause there", () => {
    const text = "It is TBA. Sign up for news.";
    expect(typeStep(text, 0, 20)).toEqual({ count: 10, pause: true });
    expect(typeStep(text, 10, 20)).toEqual({ count: 28, pause: false });
  });

  // A path or an address carries dots that are not the end of a sentence.
  it("does not pause inside a path or an address", () => {
    expect(typeStep("Write to info@macondogames.com today", 0, 40).pause).toBe(false);
  });

  it("does not pause after the last sentence", () => {
    expect(typeStep("Done.", 0, 10)).toEqual({ count: 5, pause: false });
  });
});

describe("typeRateFor", () => {
  it("types a short reply at reading speed", () => {
    expect(typeRateFor(40)).toBe(70);
  });

  it("speeds up so a long backlog is typed within four seconds", () => {
    expect(typeRateFor(600)).toBe(150);
  });
});
