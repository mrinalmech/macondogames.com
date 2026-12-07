import { describe, expect, it } from "vitest";
import { buildCorpus, type CorpusPost } from "./corpus";
import { postText } from "./post-text";

function post(overrides: Partial<CorpusPost>): CorpusPost {
  return {
    title: "A post",
    slug: "a-post",
    publishedAt: "2024-01-01T00:00:00Z",
    excerpt: null,
    postedBy: null,
    body: null,
    ...overrides,
  };
}

const block = (text: string, extra: object = {}) => ({
  _type: "block",
  _key: text,
  children: [{ _type: "span", _key: `${text}-s`, text, marks: [] }],
  markDefs: [],
  ...extra,
});

describe("postText", () => {
  it("keeps headings, links, and what each picture and clip shows", () => {
    const text = postText([
      block("The Walks", { style: "h3" }),
      {
        _type: "block",
        _key: "p",
        children: [
          { _type: "span", _key: "a", text: "Inspired by ", marks: [] },
          { _type: "span", _key: "b", text: "M.A.S.K.", marks: ["l1"] },
        ],
        markDefs: [{ _key: "l1", _type: "link", href: "https://example.com/mask" }],
      },
      { _type: "image", _key: "i", alt: "A walk cycle.", caption: "From He-Man." },
      {
        _type: "videoPair",
        _key: "v",
        left: { description: "A run." },
        right: { description: "A jump." },
        caption: null,
      },
    ]);

    expect(text).toBe(
      [
        "### The Walks",
        "Inspired by M.A.S.K. (https://example.com/mask)",
        "[Image: A walk cycle. Caption: From He-Man]",
        "[Clips: A run. A jump]",
      ].join("\n\n"),
    );
  });

  it("leaves out empty blocks and pictures with nothing to say", () => {
    expect(postText([block("   "), { _type: "image", _key: "i", alt: null }])).toBe("");
  });
});

describe("buildCorpus", () => {
  it("carries the site's facts, the pages, and every post with its path", () => {
    const corpus = buildCorpus([
      post({ title: "Animating the 80s", slug: "80s", excerpt: "How we animate.", body: [block("Walks and runs.")] }),
    ]);

    expect(corpus).toContain("Global Steel is a 2D run-and-gun platformer");
    expect(corpus).toContain("Release date: TBA");
    expect(corpus).toContain("/press");
    expect(corpus).toContain("## Animating the 80s");
    expect(corpus).toContain("/blog/80s.");
    expect(corpus).toContain("Summary: How we animate.");
    expect(corpus).toContain("Walks and runs.");
  });

  // The Studio stamps who published a post. Janice took a bare "by" as the
  // writer and contradicted the credit in the post's own text.
  it("names who posted a post, not who wrote it", () => {
    const corpus = buildCorpus([
      post({ postedBy: "Mrinal Mech", body: [block("Written by Aayush Ray Chaudhuri")] }),
    ]);

    expect(corpus).toContain("Published 2024-01-01, posted by Mrinal Mech.");
  });

  it("lists posts newest first, whatever order they arrive in", () => {
    const corpus = buildCorpus([
      post({ title: "Old", slug: "old", publishedAt: "2022-04-20T00:00:00Z" }),
      post({ title: "New", slug: "new", publishedAt: "2026-11-26T00:00:00Z" }),
    ]);

    expect(corpus.indexOf("## New")).toBeLessThan(corpus.indexOf("## Old"));
  });

  // The API caches the pack by its exact text. A pack that changed between
  // two questions would be paid for in full every time.
  it("comes out the same for the same posts, so the API can cache it", () => {
    const posts = [post({ slug: "b" }), post({ slug: "a" })];
    expect(buildCorpus(posts)).toBe(buildCorpus([...posts].reverse()));
  });

  it("says so when there are no posts", () => {
    expect(buildCorpus([])).toContain("No posts yet.");
  });
});
