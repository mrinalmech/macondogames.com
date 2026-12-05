import { revalidateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sanityCacheTag } from "@/sanity/lib/cache-tag";
import { POST } from "./route";

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

function call(secret?: string) {
  const headers: Record<string, string> = secret === undefined ? {} : { "x-revalidate-secret": secret };
  return POST(new Request("https://macondogames.com/api/revalidate", { method: "POST", headers }));
}

beforeEach(() => {
  vi.mocked(revalidateTag).mockReset();
  vi.stubEnv("REVALIDATE_SECRET", "correct-horse");
});

describe("POST /api/revalidate", () => {
  it("clears the Sanity cache for the right secret", async () => {
    const response = await call("correct-horse");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revalidated: true });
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
  });

  it("refuses everyone when the server has no secret set", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    expect((await call("")).status).toBe(401);
    expect((await call("anything")).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
