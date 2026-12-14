import { describe, expect, it } from "vitest";
import { paragraphs, splitLinks } from "./links";

describe("links in a comment", () => {
  it("links a web address and leaves the words around it", () => {
    expect(splitLinks("Read https://macondogames.com/blog today")).toEqual([
      { text: "Read " },
      { text: "https://macondogames.com/blog", href: "https://macondogames.com/blog" },
      { text: " today" },
    ]);
  });

  it("keeps the sentence's punctuation out of the link", () => {
    expect(splitLinks("See https://a.example/x.")).toEqual([
      { text: "See " },
      { text: "https://a.example/x", href: "https://a.example/x" },
      { text: "." },
    ]);
    expect(splitLinks("(see https://a.example)")).toEqual([
      { text: "(see " },
      { text: "https://a.example", href: "https://a.example" },
      { text: ")" },
    ]);
  });

  it("keeps a bracket that belongs to the address", () => {
    const url = "https://en.wikipedia.org/wiki/Contra_(video_game)";
    expect(splitLinks(`${url}!`)).toEqual([{ text: url, href: url }, { text: "!" }]);
  });

  it("links a www address over https", () => {
    expect(splitLinks("www.example.com")).toEqual([
      { text: "www.example.com", href: "https://www.example.com" },
    ]);
  });

  // Only the web: anything else stays text.
  it("never links a script or a bare word", () => {
    expect(splitLinks("javascript:alert(1) and example.com")).toEqual([
      { text: "javascript:alert(1) and example.com" },
    ]);
  });
});

describe("a comment's paragraphs", () => {
  it("breaks at blank lines and keeps single line breaks inside", () => {
    expect(paragraphs("One\r\ntwo\n\n\nThree\n")).toEqual(["One\ntwo", "Three"]);
  });
});
