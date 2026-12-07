import { describe, expect, it } from "vitest";
import { replyParts } from "./reply-links";

describe("replyParts", () => {
  it("links the site's pages by path, without the sentence's punctuation", () => {
    expect(replyParts("The kit is at /press. Posts: /blog/80s-animation-deep-dive!")).toEqual([
      { kind: "text", text: "The kit is at " },
      { kind: "page", text: "/press", href: "/press" },
      { kind: "text", text: ". Posts: " },
      { kind: "page", text: "/blog/80s-animation-deep-dive", href: "/blog/80s-animation-deep-dive" },
      { kind: "text", text: "!" },
    ]);
  });

  it("links other sites, and treats the site's own full address as a page", () => {
    expect(
      replyParts("Wishlist it (https://store.steampowered.com/app/1073970/), or see https://macondogames.com/press."),
    ).toEqual([
      { kind: "text", text: "Wishlist it (" },
      {
        kind: "site",
        text: "https://store.steampowered.com/app/1073970/",
        href: "https://store.steampowered.com/app/1073970/",
      },
      { kind: "text", text: "), or see " },
      { kind: "page", text: "https://macondogames.com/press", href: "/press" },
      { kind: "text", text: "." },
    ]);
  });

  it("leaves a slash inside a word alone", () => {
    expect(replyParts("It runs and/or guns, 24/7.")).toEqual([
      { kind: "text", text: "It runs and/or guns, 24/7." },
    ]);
  });
});
