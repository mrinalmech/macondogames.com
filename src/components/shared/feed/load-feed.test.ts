import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));

const { feedLife, loadFeed } = await import("./load-feed");

const steamNews = {
  appnews: {
    newsitems: [
      {
        gid: "1",
        title: "Steam post",
        url: "https://store.steampowered.com/news/1",
        date: 1795700357,
        contents: "",
      },
    ],
  },
};

const instagramMedia = {
  data: [
    {
      id: "2",
      caption: "Instagram post",
      media_type: "IMAGE",
      media_url: "https://scontent.cdninstagram.com/v/2.jpg",
      permalink: "https://www.instagram.com/p/2/",
      timestamp: "2026-12-01T10:00:00+0000",
    },
  ],
};

function answer(instagram: Response | Error) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.includes("steampowered")) return Response.json(steamNews);
      if (instagram instanceof Error) throw instagram;
      return instagram;
    }),
  );
}

beforeEach(() => {
  vi.stubEnv("INSTAGRAM_ACCESS_TOKEN", "token");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("loadFeed", () => {
  it("shows Steam and Instagram together", async () => {
    answer(Response.json(instagramMedia));
    const posts = await loadFeed();
    expect(posts.map((post) => post.platform)).toEqual(["instagram", "steam"]);
  });

  it("still shows Steam when Instagram answers with an error", async () => {
    answer(new Response("{}", { status: 500 }));
    const posts = await loadFeed();
    expect(posts.map((post) => post.platform)).toEqual(["steam"]);
    expect(console.error).toHaveBeenCalledWith(new Error("Instagram media 500"));
  });

  it("still shows Steam when Instagram cannot be reached", async () => {
    answer(new TypeError("fetch failed"));
    const posts = await loadFeed();
    expect(posts.map((post) => post.platform)).toEqual(["steam"]);
  });

  it("does not log the aborts Next makes while prerendering", async () => {
    answer(new DOMException("This operation was aborted", "AbortError"));
    await loadFeed();
    expect(console.error).not.toHaveBeenCalled();
  });

  // The build has no Instagram token. A feed baked into a prerender showed
  // Steam alone until the page was refreshed.
  it("stays out of prerenders", () => {
    expect(feedLife.stale).toBeLessThan(30);
  });
});
