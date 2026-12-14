import { beforeEach, describe, expect, it, vi } from "vitest";
import { commentStore } from "@/lib/comments/store";
import { GET, POST } from "./route";

vi.mock("@/lib/comments/store", () => ({ commentStore: vi.fn() }));

const key = "11111111-1111-4111-8111-111111111111";
const token = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const link = `https://macondogames.com/api/comments/unsubscribe?c=${key}&t=${token}`;

const fetch = vi.fn();
const set = vi.fn();
const commit = vi.fn();

beforeEach(() => {
  fetch.mockReset().mockResolvedValue({ _id: `comments.${key}`, unsubscribeToken: token });
  commit.mockReset().mockResolvedValue({});
  set.mockReset().mockReturnValue({ commit });
  vi.mocked(commentStore).mockReturnValue({ fetch, patch: () => ({ set }) } as never);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("/api/comments/unsubscribe", () => {
  // Mail scanners open every link in a message.
  it("only shows a button when the link is opened", async () => {
    const response = await GET(new Request(link));

    expect(await response.text()).toContain('<button type="submit">Unsubscribe</button>');
    expect(set).not.toHaveBeenCalled();
  });

  it("stops the reply emails when the button, or a mail app, posts", async () => {
    const response = await POST(
      new Request(link, { method: "POST", body: "List-Unsubscribe=One-Click" }),
    );

    expect(await response.text()).toContain("Unsubscribed");
    expect(set).toHaveBeenCalledWith({ notify: false });
  });

  it("changes nothing for a wrong token", async () => {
    const wrong = link.replace(token, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    const response = await POST(new Request(wrong, { method: "POST" }));

    expect(await response.text()).toContain("Link not found");
    expect(set).not.toHaveBeenCalled();
  });

  it("changes nothing for a link that is not one", async () => {
    const response = await POST(
      new Request("https://macondogames.com/api/comments/unsubscribe?c=post-1&t=x", {
        method: "POST",
      }),
    );

    expect(await response.text()).toContain("Link not found");
    expect(fetch).not.toHaveBeenCalled();
  });
});
