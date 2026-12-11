import { describe, expect, it } from "vitest";
import { blogPosting, graph, jsonLd, organization, videoGame, webSite } from "@/lib/structured-data";
import { site } from "@/lib/site";
import type { Post } from "@/sanity/types";

const post: Post = {
  _id: "post-1",
  title: "Playing with nostalgia",
  slug: "playing-with-nostalgia",
  publishedAt: "2022-04-20T10:00:00Z",
  updatedAt: "2024-01-05T08:00:00Z",
  excerpt: "How '80s animation shaped the game.",
  postedBy: "Mrinal",
  cover: {
    alt: "A hero in a wasteland.",
    asset: {
      url: "https://cdn.sanity.io/images/p/d/cover-1200x630.png",
      mimeType: "image/png",
      width: 1200,
      height: 630,
      lqip: null,
    },
  },
  body: null,
};

// What a crawler reads back out of the page.
const parsed = (data: unknown) => JSON.parse(jsonLd(data));

describe("a blog post's structured data", () => {
  it("describes the post at its own address", () => {
    expect(parsed(blogPosting(post))).toMatchObject({
      "@type": "BlogPosting",
      url: "https://macondogames.com/blog/playing-with-nostalgia",
      mainEntityOfPage: "https://macondogames.com/blog/playing-with-nostalgia",
      headline: "Playing with nostalgia",
      description: "How '80s animation shaped the game.",
      datePublished: "2022-04-20T10:00:00Z",
      dateModified: "2024-01-05T08:00:00Z",
      author: { "@type": "Person", name: "Mrinal", worksFor: { "@id": organization()["@id"] } },
      image: { url: "https://cdn.sanity.io/images/p/d/cover-1200x630.png", width: 1200, height: 630 },
    });
  });

  it("leaves out what the post does not have, rather than writing null", () => {
    const bare = parsed(
      blogPosting({ ...post, excerpt: null, updatedAt: null, postedBy: null, cover: null }),
    );

    expect(bare).not.toHaveProperty("description");
    expect(bare).not.toHaveProperty("dateModified");
    expect(bare).not.toHaveProperty("image");
    // With no byline, the studio wrote it.
    expect(bare.author).toEqual({ "@id": organization()["@id"] });
  });

  it("cannot close the script tag it is written into", () => {
    const text = jsonLd(blogPosting({ ...post, title: "</script><script>alert(1)</script>" }));

    expect(text).not.toContain("<");
    expect(JSON.parse(text).headline).toBe("</script><script>alert(1)</script>");
  });
});

describe("a page's graph", () => {
  // A node pointed at by @id but missing from the page is a dangling
  // reference to a validator.
  for (const [page, data] of [
    ["home", graph(webSite(), organization(), videoGame())],
    ["press", graph(videoGame(), organization())],
    ["a blog post", graph(blogPosting(post), organization())],
  ] as const) {
    it(`on ${page} holds every node it refers to`, () => {
      const nodes = parsed(data)["@graph"] as Record<string, unknown>[];
      const ids = new Set(nodes.map((node) => node["@id"]));
      const refs = JSON.stringify(nodes).match(/\{"@id":"[^"]+"\}/g) ?? [];

      expect(refs.length).toBeGreaterThan(0);
      for (const ref of refs) expect(ids).toContain(JSON.parse(ref)["@id"]);
    });
  }

  it("points the game's pictures at files the site serves", () => {
    const game = parsed(videoGame());

    expect(game.image.length).toBeGreaterThan(1);
    for (const url of game.image) expect(url).toMatch(/^https:\/\/macondogames\.com\/press\/.+\.png$/);
  });

  it("names the site as the studio", () => {
    expect(parsed(webSite())).toMatchObject({
      "@type": "WebSite",
      name: "Macondo Games",
      url: "https://macondogames.com",
      publisher: { "@id": organization()["@id"] },
    });
  });
});

describe("the game's Steam page", () => {
  // It is the game's page, so a crawler must not read it as the studio's.
  it("belongs to the game, not the studio", () => {
    expect(parsed(organization()).sameAs).not.toContain(site.featuredGame.steamUrl);
    expect(parsed(videoGame()).sameAs).toContain(site.featuredGame.steamUrl);
  });

  it("leaves the studio its other profiles", () => {
    expect(parsed(organization()).sameAs).toContain("https://bsky.app/profile/macondo-games.bsky.social");
  });
});
