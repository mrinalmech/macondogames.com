import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadImageAssets } from "@/sanity/lib/images";
import { cachedSanity } from "@/sanity/lib/live";
import { loadPost, loadPosts } from "./posts";

vi.mock("@/sanity/lib/live", () => ({ cachedSanity: vi.fn() }));
vi.mock("@/sanity/lib/images", () => ({ loadImageAssets: vi.fn() }));

function asset(id: string) {
  return {
    _id: id,
    url: `https://cdn.sanity.io/images/p/production/${id}.png`,
    mimeType: "image/png",
    width: 1200,
    height: 800,
    lqip: "data:image/jpeg;base64,AAAA",
  };
}

function hydrated(id: string) {
  const { _id, ...rest } = asset(id);
  void _id;
  return rest;
}

function sanityReturns(data: unknown) {
  vi.mocked(cachedSanity).mockResolvedValue({ data } as Awaited<ReturnType<typeof cachedSanity>>);
}

beforeEach(() => {
  vi.mocked(loadImageAssets).mockImplementation(async (ids) =>
    ids.filter((id): id is string => Boolean(id)).filter((id) => id !== "image-gone").map(asset),
  );
});

describe("loadPost", () => {
  it("fills in every picture: the cover, single images, and both sides of a pair", async () => {
    sanityReturns({
      _id: "post-1",
      title: "80s animation deep dive",
      slug: "80s-animation-deep-dive",
      publishedAt: "2022-04-20T00:00:00Z",
      excerpt: null,
      postedBy: null,
      cover: { alt: "A cel", asset: { _ref: "image-cover" } },
      body: [
        { _type: "block", _key: "a", children: [] },
        { _type: "image", _key: "b", alt: "Storyboard", asset: { _ref: "image-board" } },
        {
          _type: "imagePair",
          _key: "c",
          left: { alt: "Before", asset: { _ref: "image-left" } },
          right: { alt: "After", asset: { _ref: "image-gone" } },
        },
      ],
    });

    const post = await loadPost("80s-animation-deep-dive");

    expect(loadImageAssets).toHaveBeenCalledWith([
      "image-cover",
      "image-board",
      "image-left",
      "image-gone",
    ]);
    expect(post?.cover).toEqual({ alt: "A cel", asset: hydrated("image-cover") });
    expect(post?.body).toEqual([
      { _type: "block", _key: "a", children: [] },
      { _type: "image", _key: "b", alt: "Storyboard", asset: hydrated("image-board") },
      {
        _type: "imagePair",
        _key: "c",
        left: { alt: "Before", asset: hydrated("image-left") },
        // A deleted file leaves the slot empty instead of breaking the page.
        right: { alt: "After", asset: null },
      },
    ]);
  });

  it("fills in each clip's poster, alone and in a pair, and keeps its file", async () => {
    const clip = (name: string) => `https://cdn.sanity.io/files/p/production/${name}.mp4`;
    sanityReturns({
      _id: "post-3",
      title: "Walk cycles",
      slug: "walk-cycles",
      cover: null,
      body: [
        {
          _type: "video",
          _key: "a",
          caption: "A walk",
          description: "A soldier walking",
          src: clip("walk"),
          poster: { asset: { _ref: "image-walk" } },
        },
        {
          _type: "videoPair",
          _key: "b",
          caption: null,
          left: { description: "Run", src: clip("run"), poster: { asset: { _ref: "image-run" } } },
          right: { description: "Jump", src: clip("jump"), poster: { asset: { _ref: "image-gone" } } },
        },
      ],
    });

    const post = await loadPost("walk-cycles");

    expect(loadImageAssets).toHaveBeenCalledWith([
      undefined,
      "image-walk",
      "image-run",
      "image-gone",
    ]);
    expect(post?.body).toEqual([
      {
        _type: "video",
        _key: "a",
        caption: "A walk",
        description: "A soldier walking",
        src: clip("walk"),
        poster: hydrated("image-walk"),
      },
      {
        _type: "videoPair",
        _key: "b",
        caption: null,
        left: { description: "Run", src: clip("run"), poster: hydrated("image-run") },
        // A deleted poster leaves the clip without one; the page skips it.
        right: { description: "Jump", src: clip("jump"), poster: null },
      },
    ]);
  });

  it("returns null for a slug with no post", async () => {
    sanityReturns(null);
    expect(await loadPost("missing")).toBeNull();
  });

  it("handles a post with no cover and no body", async () => {
    sanityReturns({ _id: "post-2", title: "Bare", slug: "bare", cover: null, body: null });

    const post = await loadPost("bare");
    expect(post?.cover).toBeNull();
    expect(post?.body).toBeNull();
  });
});

describe("loadPosts", () => {
  it("fills in each card's cover", async () => {
    sanityReturns([
      { _id: "a", title: "A", slug: "a", cover: { alt: "", asset: { _ref: "image-a" } } },
      { _id: "b", title: "B", slug: "b", cover: null },
    ]);

    const cards = await loadPosts();
    expect(cards.map((card) => card.cover)).toEqual([
      { alt: "", asset: hydrated("image-a") },
      null,
    ]);
  });
});
