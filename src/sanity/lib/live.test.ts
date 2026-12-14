import { beforeEach, describe, expect, it, vi } from "vitest";

const createClient = vi.fn((config: object) => ({ config }));
const defineLive = vi.fn(() => ({ sanityFetch: vi.fn(), SanityLive: () => null }));

vi.mock("next-sanity", () => ({ createClient }));
vi.mock("next-sanity/live", () => ({ defineLive }));
vi.mock("next/cache", () => ({ cacheTag: vi.fn() }));

describe("the site's Sanity reads", () => {
  beforeEach(() => {
    vi.resetModules();
    createClient.mockClear();
    vi.stubEnv("SANITY_API_READ_TOKEN", "read-token");
  });

  // defineLive sends its serverToken only with drafts. Without the token on
  // the client, published reads cannot see comments, whose IDs are private,
  // and every post shows none.
  it("read published content with the token, so approved comments show", async () => {
    await import("@/sanity/lib/live");

    expect(createClient).toHaveBeenCalledWith(
      expect.objectContaining({ perspective: "published", token: "read-token" }),
    );
  });

  it("never hand the token to the browser", async () => {
    await import("@/sanity/lib/live");

    expect(defineLive).toHaveBeenCalledWith(expect.objectContaining({ browserToken: false }));
  });
});
