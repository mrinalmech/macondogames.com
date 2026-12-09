import { describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
vi.mock("@/components/shared/feed/load-feed", () => ({
  loadFeed: vi.fn(async () => [{ id: "steam-1", platform: "steam" }]),
}));

const { GET } = await import("./route");

describe("GET /api/feed", () => {
  it("answers with the feed and keeps browsers from caching it", async () => {
    const response = await GET();

    expect(await response.json()).toEqual([{ id: "steam-1", platform: "steam" }]);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
