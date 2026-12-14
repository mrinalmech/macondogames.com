import { describe, expect, it } from "vitest";
import {
  expectedKeyboard,
  guessKeyboard,
  keyboardStorageKey,
  rememberKeyboard,
  screenKey,
} from "./keyboard";

function memoryStore(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

const iphone = { width: 393, height: 852, landscape: false };

describe("the keyboard height the chat expects", () => {
  // A short guess leaves the field under the keyboard, and Safari slides the
  // view: the jerk this is here to stop.
  it("guesses at least as tall as an iPhone's keyboard and Safari's bar", () => {
    // iPhone 15: a 336px keyboard with predictions, and Safari's 44px bar.
    expect(guessKeyboard(iphone)).toBeGreaterThanOrEqual(336 + 44);
    // iPhone SE: 260px and the bar.
    expect(guessKeyboard({ width: 375, height: 667, landscape: false })).toBeGreaterThanOrEqual(
      260 + 44,
    );
    // On its side, from the short side, since iOS keeps the screen upright.
    expect(guessKeyboard({ ...iphone, landscape: true })).toBeGreaterThanOrEqual(209 + 44);
    expect(guessKeyboard({ ...iphone, landscape: true })).toBeLessThan(393);
  });

  it("uses the height last seen on the same screen, and guesses on another", () => {
    const store = memoryStore();
    rememberKeyboard(store, iphone, 371.4);
    expect(expectedKeyboard(store, iphone)).toBe(371);
    expect(expectedKeyboard(store, { ...iphone, landscape: true })).toBe(
      guessKeyboard({ ...iphone, landscape: true }),
    );
    // The same phone reported with its sides the other way round.
    expect(screenKey({ width: 852, height: 393, landscape: false })).toBe(screenKey(iphone));
  });

  it("guesses when storage is off, broken, or holds nonsense", () => {
    expect(expectedKeyboard(null, iphone)).toBe(guessKeyboard(iphone));
    expect(expectedKeyboard(memoryStore({ [keyboardStorageKey]: "{" }), iphone)).toBe(
      guessKeyboard(iphone),
    );
    const tooTall = JSON.stringify({ [screenKey(iphone)]: 5000 });
    expect(expectedKeyboard(memoryStore({ [keyboardStorageKey]: tooTall }), iphone)).toBe(
      guessKeyboard(iphone),
    );
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(() => rememberKeyboard(full, iphone, 371)).not.toThrow();
  });
});
