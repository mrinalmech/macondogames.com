import { describe, expect, it } from "vitest";
import type { CorpusPost } from "@/lib/chat/corpus";
import { site } from "@/lib/site";
import { buildLlmsFull, buildLlmsTxt } from "./llms-txt";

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

const older = post({
  title: "Walk cycles",
  slug: "walk-cycles",
  publishedAt: "2024-03-01T00:00:00Z",
  excerpt: "How the squad\nwalks.",
  postedBy: "Mrinal",
  body: [block("Frames", { style: "h2" }), block("Twelve of them.")],
});
const newer = post({ title: "Rebuilding the website", slug: "rebuilding", publishedAt: "2025-06-01T00:00:00Z" });

describe("llms.txt", () => {
  it("opens with the studio's name and summary, as llmstxt.org lays it out", () => {
    const lines = buildLlmsTxt([older]).split("\n");
    expect(lines[0]).toBe(`# ${site.name}`);
    expect(lines.filter((line) => line.startsWith("# "))).toHaveLength(1);
    expect(lines[2]).toBe(`> ${site.description}`);
  });

  it("links every post at its full address, newest first, with its summary on one line", () => {
    const text = buildLlmsTxt([older, newer]);
    const newerAt = text.indexOf(`- [Rebuilding the website](${site.url}/blog/rebuilding)`);
    const olderAt = text.indexOf(`- [Walk cycles](${site.url}/blog/walk-cycles): How the squad walks.`);
    expect(newerAt).toBeGreaterThan(-1);
    expect(olderAt).toBeGreaterThan(newerAt);
  });

  it("points to the full text and the site's pages", () => {
    const text = buildLlmsTxt([]);
    for (const path of ["/llms-full.txt", "/press", "/blog", "/contact"]) {
      expect(text).toContain(`](${site.url}${path})`);
    }
    expect(text).toContain(site.featuredGame.steamUrl);
  });

  it("comes out the same whatever order Sanity returns the posts in", () => {
    expect(buildLlmsTxt([older, newer])).toBe(buildLlmsTxt([newer, older]));
    expect(buildLlmsFull([older, newer])).toBe(buildLlmsFull([newer, older]));
  });
});

describe("llms-full.txt", () => {
  it("carries each post's text, with its headings under the post's title", () => {
    const text = buildLlmsFull([older]);
    expect(text).toContain(`### Walk cycles\n\n${site.url}/blog/walk-cycles. Published 2024-03-01, posted by Mrinal.`);
    expect(text).toContain("#### Frames\n\nTwelve of them.");
    expect(text).not.toMatch(/^## Frames$/m);
  });

  it("carries the factsheet, the press downloads, and where to reach the studio", () => {
    const text = buildLlmsFull([]);
    expect(text).toContain("- Release date: TBA");
    expect(text).toContain(`](${site.url}/press/download/screenshots)`);
    expect(text).toContain(`- Wishlist: [Steam](${site.featuredGame.steamUrl})`);
  });
});
