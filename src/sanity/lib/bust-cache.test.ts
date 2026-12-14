import { updateTag } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bustSanityCache } from "./bust-cache";
import { sanityCacheTag } from "./cache-tag";
import { notifyReplies } from "@/lib/comments/notify-replies";
import { clearEdge, clearEdgeSoon } from "./clear-edge";

const fetchDataset = vi.fn();

vi.mock("next/cache", () => ({ updateTag: vi.fn() }));
vi.mock("next-sanity", () => ({ createClient: () => ({ fetch: fetchDataset }) }));
vi.mock("./clear-edge", () => ({ clearEdge: vi.fn(), clearEdgeSoon: vi.fn() }));
vi.mock("@/lib/comments/notify-replies", () => ({ notifyReplies: vi.fn() }));

// Each publish leaves the dataset a little newer than the last.
let edits = 0;

function datasetIsNewer() {
  edits += 1;
  fetchDataset.mockResolvedValue({ count: 10, latest: `2026-12-09T00:00:${String(edits).padStart(2, "0")}Z` });
}

let error: ReturnType<typeof vi.spyOn>;

function liveSiteAnswers(status: number) {
  const fetch = vi.fn(async () => new Response(null, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

// Runs a publish through the wait for Content Lake to settle.
async function publish(options?: { soon?: boolean }) {
  const done = bustSanityCache(options);
  await vi.advanceTimersByTimeAsync(3000);
  await done;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(updateTag).mockReset();
  vi.mocked(clearEdge).mockReset().mockResolvedValue(true);
  vi.mocked(clearEdgeSoon).mockReset();
  vi.mocked(notifyReplies).mockReset().mockResolvedValue(0);
  fetchDataset.mockReset();
  datasetIsNewer();
  error = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("REVALIDATE_SECRET", "correct-horse");
});

afterEach(() => {
  vi.useRealTimers();
});

describe("bustSanityCache", () => {
  it("waits for Content Lake to settle, then clears this server's Sanity cache", async () => {
    liveSiteAnswers(200);
    const done = bustSanityCache();

    // Cleared too early, the cache would refill with the previous version.
    await vi.advanceTimersByTimeAsync(2999);
    expect(updateTag).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(updateTag).toHaveBeenCalledWith(sanityCacheTag);
  });

  it("from local dev, also clears the live site's cache with the secret", async () => {
    const fetch = liveSiteAnswers(200);
    await publish();

    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith("https://macondogames.com/api/revalidate", {
      method: "POST",
      headers: { "x-revalidate-secret": "correct-horse" },
      cache: "no-store",
    });
    expect(error).not.toHaveBeenCalled();
  });

  it("on the live site, clears only its own cache", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const fetch = liveSiteAnswers(200);
    await publish();

    expect(updateTag).toHaveBeenCalledWith(sanityCacheTag);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("on the live site, also clears the pages CloudFront holds", async () => {
    vi.stubEnv("NODE_ENV", "production");
    liveSiteAnswers(200);
    await publish();

    expect(clearEdge).toHaveBeenCalledOnce();
  });

  // Local dev has no CloudFront key. The live site clears the edge when the
  // publish reaches its /api/revalidate.
  it("from local dev, leaves CloudFront to the live site", async () => {
    liveSiteAnswers(200);
    await publish();

    expect(clearEdge).not.toHaveBeenCalled();
  });

  it("leaves CloudFront alone when nothing was published", async () => {
    vi.stubEnv("NODE_ENV", "production");
    liveSiteAnswers(200);
    await publish();
    vi.mocked(clearEdge).mockClear();

    await publish();
    expect(clearEdge).not.toHaveBeenCalled();
  });

  it("from local dev without a secret, leaves the live site alone", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    const fetch = liveSiteAnswers(200);
    await publish();

    expect(updateTag).toHaveBeenCalledWith(sanityCacheTag);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("logs when the live site refuses, for example a wrong secret", async () => {
    liveSiteAnswers(401);
    await publish();
    expect(error).toHaveBeenCalledWith("Live site cache was not cleared (401).");
  });

  it("stays quiet when the live site has no revalidate route yet", async () => {
    liveSiteAnswers(404);
    await publish();
    expect(error).not.toHaveBeenCalled();
  });

  it("logs, without throwing, when the live site cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(publish()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith("Live site cache was not cleared.");
  });

  it("leaves the cache alone when nothing was published since the last clear", async () => {
    liveSiteAnswers(200);
    await publish();
    vi.mocked(updateTag).mockReset();

    // Same dataset: a call from someone who is not publishing.
    await publish();
    expect(updateTag).not.toHaveBeenCalled();

    datasetIsNewer();
    await publish();
    expect(updateTag).toHaveBeenCalledWith(sanityCacheTag);
  });

  it("clears anyway when the dataset cannot be read", async () => {
    liveSiteAnswers(200);
    fetchDataset.mockRejectedValue(new Error("offline"));
    await publish();
    expect(updateTag).toHaveBeenCalledWith(sanityCacheTag);
  });

  // A run of comment approvals costs CloudFront one invalidation.
  it("on the live site, lets a comment's change wait for the edge", async () => {
    vi.stubEnv("NODE_ENV", "production");
    liveSiteAnswers(200);
    await publish({ soon: true });

    expect(updateTag).toHaveBeenCalledWith(sanityCacheTag);
    expect(clearEdgeSoon).toHaveBeenCalledOnce();
    expect(clearEdge).not.toHaveBeenCalled();
  });

  it("on the live site, announces the replies just approved", async () => {
    vi.stubEnv("NODE_ENV", "production");
    liveSiteAnswers(200);
    await publish({ soon: true });

    expect(notifyReplies).toHaveBeenCalledOnce();
  });

  it("from local dev, asks the live site to wait too, and leaves the email to it", async () => {
    const fetch = liveSiteAnswers(200);
    await publish({ soon: true });

    expect(fetch).toHaveBeenCalledWith(
      "https://macondogames.com/api/revalidate?soon=1",
      expect.objectContaining({ method: "POST" }),
    );
    expect(notifyReplies).not.toHaveBeenCalled();
  });

  it("stops checking past 30 calls a minute", async () => {
    liveSiteAnswers(200);
    fetchDataset.mockClear();
    const calls = Array.from({ length: 40 }, () => bustSanityCache());
    await vi.advanceTimersByTimeAsync(3000);
    await Promise.all(calls);

    // Earlier tests in this file already used some of the minute's share.
    expect(fetchDataset.mock.calls.length).toBeLessThanOrEqual(30);
    expect(fetchDataset.mock.calls.length).toBeGreaterThan(0);
  });

});
