import { revalidateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sanityCacheTag } from "@/sanity/lib/cache-tag";
import { clearEdge } from "@/sanity/lib/clear-edge";
import { POST } from "./route";

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("@/sanity/lib/clear-edge", () => ({ clearEdge: vi.fn() }));

function call(secret?: string) {
  const headers: Record<string, string> = secret === undefined ? {} : { "x-revalidate-secret": secret };
  return POST(new Request("https://macondogames.com/api/revalidate", { method: "POST", headers }));
}

beforeEach(() => {
  vi.mocked(revalidateTag).mockReset();
  vi.mocked(clearEdge).mockReset().mockResolvedValue(true);
  vi.stubEnv("REVALIDATE_SECRET", "correct-horse");
});

describe("POST /api/revalidate", () => {
  it("clears the Sanity cache for the right secret", async () => {
    const response = await call("correct-horse");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revalidated: true, edge: true });
    expect(revalidateTag).toHaveBeenCalledWith(sanityCacheTag, { expire: 0 });
    // CloudFront would otherwise serve the old pages until New Year.
    expect(clearEdge).toHaveBeenCalledOnce();
  });

  it("still clears the server's cache when CloudFront could not be cleared", async () => {
    vi.mocked(clearEdge).mockResolvedValue(false);
    const response = await call("correct-horse");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revalidated: true, edge: false });
    expect(revalidateTag).toHaveBeenCalledWith(sanityCacheTag, { expire: 0 });
  });

  it.each([
    ["a wrong secret", "correct-hors"],
    ["a longer secret", "correct-horse-battery"],
    ["an empty secret", ""],
    ["no secret", undefined],
  ])("refuses %s", async (_, secret) => {
    expect((await call(secret)).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(clearEdge).not.toHaveBeenCalled();
  });

  it("refuses everyone when the server has no secret set", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    expect((await call("")).status).toBe(401);
    expect((await call("anything")).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
