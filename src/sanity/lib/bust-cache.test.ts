import { updateTag } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bustSanityCache } from "./bust-cache";
import { sanityCacheTag } from "./cache-tag";

vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

let error: ReturnType<typeof vi.spyOn>;

function liveSiteAnswers(status: number) {
  const fetch = vi.fn(async () => new Response(null, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

// Runs a publish through the wait for Content Lake to settle.
async function publish() {
  const done = bustSanityCache();
  await vi.advanceTimersByTimeAsync(3000);
  await done;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(updateTag).mockReset();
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
});
