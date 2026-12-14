import { beforeEach, describe, expect, it, vi } from "vitest";
import { tellCommenter } from "./mail";
import { notifyReplies } from "./notify-replies";
import { commentStore } from "./store";

vi.mock("./store", () => ({ commentStore: vi.fn() }));
vi.mock("./mail", () => ({ tellCommenter: vi.fn() }));

const fetch = vi.fn();
const commit = vi.fn();
const patches: { id: string; rev?: string; set?: object }[] = [];

function patch(id: string) {
  const entry: (typeof patches)[number] = { id };
  patches.push(entry);
  const chain = {
    ifRevisionId(rev: string) {
      entry.rev = rev;
      return chain;
    },
    set(value: object) {
      entry.set = value;
      return chain;
    },
    commit,
  };
  return chain;
}

const parent = {
  _id: "comments.11111111-1111-4111-8111-111111111111",
  name: "Ada",
  email: "ada@example.com",
  status: "approved",
  notify: true,
  unsubscribeToken: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
};

const reply = {
  _id: "comments.22222222-2222-4222-8222-222222222222",
  _rev: "rev-1",
  name: "Macondo Games",
  email: null,
  body: "Thanks, Ada!",
  post: { title: "Playing with nostalgia", slug: "playing-with-nostalgia" },
  parent,
};

beforeEach(() => {
  patches.length = 0;
  fetch.mockReset().mockResolvedValue([reply]);
  commit.mockReset().mockResolvedValue({});
  vi.mocked(commentStore).mockReturnValue({ fetch, patch } as never);
  vi.mocked(tellCommenter).mockReset().mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("notifyReplies", () => {
  it("emails a commenter who asked about replies, once the reply is approved", async () => {
    expect(await notifyReplies()).toBe(1);

    expect(tellCommenter).toHaveBeenCalledWith({
      to: "ada@example.com",
      name: "Ada",
      commentId: parent._id,
      token: parent.unsubscribeToken,
      reply: { id: reply._id, name: "Macondo Games", body: "Thanks, Ada!" },
      post: { title: "Playing with nostalgia", slug: "playing-with-nostalgia" },
    });
  });

  // Marked at the revision it read, so a second server reading the same
  // reply loses the race and sends nothing.
  it("claims each reply before its email goes", async () => {
    await notifyReplies();
    expect(patches).toEqual([
      { id: reply._id, rev: "rev-1", set: { notifiedAt: expect.any(String) } },
    ]);
  });

  it("sends nothing for a reply another call already claimed", async () => {
    commit.mockRejectedValue(new Error("revision mismatch"));
    expect(await notifyReplies()).toBe(0);
    expect(tellCommenter).not.toHaveBeenCalled();
  });

  it("marks, without emailing, a reply whose commenter did not ask or has unsubscribed", async () => {
    fetch.mockResolvedValue([{ ...reply, parent: { ...parent, notify: false } }]);
    expect(await notifyReplies()).toBe(0);
    expect(tellCommenter).not.toHaveBeenCalled();
    expect(patches).toHaveLength(1);
  });

  it("does not tell people about their own replies", async () => {
    fetch.mockResolvedValue([{ ...reply, email: "ADA@example.com" }]);
    expect(await notifyReplies()).toBe(0);
    expect(tellCommenter).not.toHaveBeenCalled();
  });

  it("does not email about a comment that is no longer approved", async () => {
    fetch.mockResolvedValue([{ ...reply, parent: { ...parent, status: "trash" } }]);
    expect(await notifyReplies()).toBe(0);
  });

  it("does nothing without the write token", async () => {
    vi.mocked(commentStore).mockReturnValue(undefined);
    expect(await notifyReplies()).toBe(0);
    expect(fetch).not.toHaveBeenCalled();
  });
});
