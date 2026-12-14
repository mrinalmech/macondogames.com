import { beforeEach, describe, expect, it, vi } from "vitest";
import { commentStore } from "@/lib/comments/store";
import { GET } from "./route";

vi.mock("@/lib/comments/store", () => ({ commentStore: vi.fn() }));

const waiting = "11111111-1111-4111-8111-111111111111";
const approved = "22222222-2222-4222-8222-222222222222";
const trashed = "33333333-3333-4333-8333-333333333333";
const deleted = "44444444-4444-4444-8444-444444444444";

const fetch = vi.fn();

let ips = 0;

function ask(ids: string) {
  ips += 1;
  return GET(
    new Request(`https://macondogames.com/api/comments/status?ids=${ids}`, {
      headers: { "x-forwarded-for": `198.51.100.${ips}, 10.0.0.1` },
    }),
  );
}

beforeEach(() => {
  fetch.mockReset().mockResolvedValue([
    { _id: `comments.${waiting}`, status: "pending" },
    { _id: `comments.${approved}`, status: "approved" },
    { _id: `comments.${trashed}`, status: "trash" },
  ]);
  vi.mocked(commentStore).mockReturnValue({ fetch } as never);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /api/comments/status", () => {
  it("tells a browser where its comments stand, and nothing more", async () => {
    const response = await ask([waiting, approved, trashed, deleted].join(","));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      statuses: { [waiting]: "pending", [approved]: "approved", [trashed]: "removed", [deleted]: "removed" },
    });
    expect(fetch).toHaveBeenCalledWith(expect.any(String), {
      ids: [waiting, approved, trashed, deleted].map((key) => `comments.${key}`),
    });
  });

  it("asks only about comment keys", async () => {
    expect((await ask("post-1")).status).toBe(400);
    expect((await ask("")).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers for no more than twenty at once", async () => {
    const many = Array.from({ length: 21 }, (_, index) =>
      `${String(index).padStart(8, "0")}-1111-4111-8111-111111111111`,
    );
    expect((await ask(many.join(","))).status).toBe(400);
  });

  it("is unavailable on a live site without the write token", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.mocked(commentStore).mockReturnValue(undefined);
    expect((await ask(waiting)).status).toBe(503);
  });
});
