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
  commentCount: 0,
  allowComments: null,
  commentsCloseAt: null,
  comments: [],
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

  it("carries the approved comments, threaded, with the studio's replies as the studio", () => {
    const first = "comments.11111111-1111-4111-8111-111111111111";
    const reply = "comments.22222222-2222-4222-8222-222222222222";
    const orphan = "comments.33333333-3333-4333-8333-333333333333";
    const url = "https://macondogames.com/blog/playing-with-nostalgia";
    const data = parsed(
      blogPosting({
        ...post,
        comments: [
          {
            _id: first,
            name: "Ada",
            body: "Love the parallax.",
            byStudio: false,
            parentId: null,
            createdAt: "2026-12-01T10:00:00Z",
          },
          {
            _id: reply,
            name: "Macondo Games",
            body: "Thanks!",
            byStudio: true,
            parentId: first,
            createdAt: "2026-12-01T11:00:00Z",
          },
          // Its comment was trashed, so the page does not show it.
          {
            _id: orphan,
            name: "Bo",
            body: "Agreed.",
            byStudio: false,
            parentId: "comments.44444444-4444-4444-8444-444444444444",
            createdAt: "2026-12-01T12:00:00Z",
          },
        ],
      }),
    );

    expect(data.commentCount).toBe(2);
    expect(data.comment).toEqual([
      {
        "@type": "Comment",
        "@id": `${url}#comment-11111111-1111-4111-8111-111111111111`,
        url: `${url}#comment-11111111-1111-4111-8111-111111111111`,
        text: "Love the parallax.",
        dateCreated: "2026-12-01T10:00:00Z",
        author: { "@type": "Person", name: "Ada" },
      },
      {
        "@type": "Comment",
        "@id": `${url}#comment-22222222-2222-4222-8222-222222222222`,
        url: `${url}#comment-22222222-2222-4222-8222-222222222222`,
        text: "Thanks!",
        dateCreated: "2026-12-01T11:00:00Z",
        author: { "@id": organization()["@id"] },
        parentItem: { "@id": `${url}#comment-11111111-1111-4111-8111-111111111111` },
      },
    ]);
  });

  it("counts no comments and lists none on a post without them", () => {
    const data = parsed(blogPosting(post));

    expect(data.commentCount).toBe(0);
    expect(data).not.toHaveProperty("comment");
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

  // A search for the address's spelling should still find the studio.
  it("gives the site and the studio their one-word name", () => {
    for (const thing of [webSite(), organization()]) {
      expect(parsed(thing)).toMatchObject({ name: "Macondo Games", alternateName: "macondogames" });
    }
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
    expect(parsed(organization()).sameAs).toContain("https://bsky.app/profile/macondogames.com");
  });
});
