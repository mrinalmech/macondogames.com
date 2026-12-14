import { beforeEach, describe, expect, it, vi } from "vitest";
import { tellStudio } from "@/lib/comments/mail";
import { commentStore } from "@/lib/comments/store";
import { clearSite } from "@/sanity/lib/clear-site";
import { postComment } from "./post-comment";

// Each test comments from its own address, so the rate limit counts per test.
const visitor = vi.hoisted(() => ({ ip: "203.0.113.1" }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": `${visitor.ip}, 10.0.0.1` }),
}));
vi.mock("@/lib/comments/store", () => ({ commentStore: vi.fn() }));
vi.mock("@/lib/comments/mail", () => ({ tellStudio: vi.fn() }));
vi.mock("@/sanity/lib/clear-site", () => ({ clearSite: vi.fn() }));

const idle = { status: "idle" } as const;
const first = "comments.11111111-1111-4111-8111-111111111111";
const reply = "comments.22222222-2222-4222-8222-222222222222";

type Facts = {
  post: object | null;
  settings: object | null;
  parent: object | null;
  duplicate: boolean;
  returning: boolean;
};

const openPost = {
  _id: "post-1",
  title: "Playing with nostalgia",
  slug: "playing-with-nostalgia",
  publishedAt: "2026-12-01T00:00:00Z",
  allowComments: null,
  commentsCloseAt: null,
};

const fetchFacts = vi.fn();
const create = vi.fn();

function sanityKnows(change: Partial<Facts> = {}) {
  fetchFacts.mockResolvedValue({
    post: openPost,
    settings: null,
    parent: null,
    duplicate: false,
    returning: false,
    ...change,
  });
}

function form(change: Record<string, string> = {}) {
  const data = new FormData();
  const fields = {
    postId: "post-1",
    name: "  Ada Lovelace ",
    email: "Ada@Example.com",
    url: "",
    comment: "Love the parallax in the second level.",
    "g-recaptcha-response": "token-123",
    ...change,
  };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

function googleSays(result: object) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(result)),
  );
}

const stored = () => create.mock.calls[0][0] as Record<string, unknown>;

let ips = 0;

beforeEach(() => {
  ips += 1;
  visitor.ip = `203.0.113.${ips}`;
  fetchFacts.mockReset();
  create.mockReset().mockImplementation(async (doc: object) => ({
    ...doc,
    _createdAt: "2026-12-14T10:00:00Z",
  }));
  vi.mocked(commentStore).mockReturnValue({ fetch: fetchFacts, create } as never);
  vi.mocked(tellStudio).mockReset().mockResolvedValue(true);
  vi.mocked(clearSite).mockReset();
  sanityKnows();
  googleSays({ success: true, action: "comment", score: 0.9 });
  vi.stubEnv("RECAPTCHA_SECRET_KEY", "secret");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("postComment", () => {
  it("holds a first comment for approval, privately, and tells the studio", async () => {
    const result = await postComment(idle, form());

    expect(result).toEqual({
      status: "posted",
      comment: {
        id: expect.stringMatching(/^comments\.[0-9a-f-]{36}$/),
        postId: "post-1",
        parentId: null,
        name: "Ada Lovelace",
        website: null,
        body: "Love the parallax in the second level.",
        createdAt: "2026-12-14T10:00:00Z",
        approved: false,
      },
    });
    // The ID keeps it, and the email, out of the public dataset.
    expect(stored()).toMatchObject({
      _id: expect.stringMatching(/^comments\./),
      _type: "comment",
      status: "pending",
      heldFor: "first comment from this address",
      post: { _type: "reference", _ref: "post-1", _weak: true },
      name: "Ada Lovelace",
      email: "ada@example.com",
      notify: false,
    });
    expect(stored()).not.toHaveProperty("unsubscribeToken");
    expect(tellStudio).toHaveBeenCalledWith(
      expect.objectContaining({ status: "pending", email: "ada@example.com" }),
    );
    expect(clearSite).not.toHaveBeenCalled();
  });

  it("checks the address against earlier comments in lower case", async () => {
    await postComment(idle, form());
    expect(fetchFacts).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ email: "ada@example.com", text: "Love the parallax in the second level." }),
    );
  });

  it("posts a returning commenter at once, and clears the cached pages", async () => {
    sanityKnows({ returning: true });
    const result = await postComment(idle, form());

    expect(result).toMatchObject({ status: "posted", comment: { approved: true } });
    expect(stored().status).toBe("approved");
    expect(stored()).not.toHaveProperty("heldFor");
    expect(clearSite).toHaveBeenCalledWith({ soon: true });
  });

  it("keeps a reply-email token only when the box is ticked", async () => {
    await postComment(idle, form({ notify: "yes" }));
    expect(stored()).toMatchObject({ notify: true, unsubscribeToken: expect.any(String) });
  });

  it("stores a website typed without its scheme as https", async () => {
    await postComment(idle, form({ url: "ada.example" }));
    expect(stored().website).toBe("https://ada.example");
  });

  it("files a reply to a reply under the comment that began the thread", async () => {
    sanityKnows({ parent: { _id: reply, post: "post-1", parent: first, status: "approved", name: "Bo" } });
    const result = await postComment(idle, form({ parentId: reply }));

    expect(stored().parent).toEqual({ _type: "reference", _ref: first, _weak: true });
    expect(result).toMatchObject({ comment: { parentId: first } });
  });

  it("refuses a reply to a comment that is not approved, or is on another post", async () => {
    sanityKnows({ parent: { _id: first, post: "post-1", parent: null, status: "pending", name: "Bo" } });
    expect(await postComment(idle, form({ parentId: first }))).toEqual({ status: "closed" });

    sanityKnows({ parent: { _id: first, post: "post-2", parent: null, status: "approved", name: "Bo" } });
    expect(await postComment(idle, form({ parentId: first }))).toEqual({ status: "closed" });
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses a parent that is not a comment's ID", async () => {
    expect(await postComment(idle, form({ parentId: "post-1" }))).toEqual({ status: "failed" });
    expect(fetchFacts).not.toHaveBeenCalled();
  });

  it("refuses a post that has closed or switched comments off", async () => {
    sanityKnows({ post: { ...openPost, commentsCloseAt: "2026-12-02T00:00:00Z" } });
    expect(await postComment(idle, form())).toEqual({ status: "closed" });

    sanityKnows({ post: { ...openPost, allowComments: false } });
    expect(await postComment(idle, form())).toEqual({ status: "closed" });
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses the same comment twice", async () => {
    sanityKnows({ duplicate: true });
    expect(await postComment(idle, form())).toEqual({ status: "duplicate" });
    expect(create).not.toHaveBeenCalled();
  });

  it("returns the field errors without asking anyone", async () => {
    const result = await postComment(idle, form({ email: "ada@", comment: "" }));
    expect(result).toEqual({
      status: "invalid",
      errors: { email: "That email doesn't look right.", comment: "Write a comment." },
    });
    expect(fetchFacts).not.toHaveBeenCalled();
  });

  it("stores nothing a bot fills in the hidden field", async () => {
    await postComment(idle, form({ website: "https://spam.example" }));
    expect(create).not.toHaveBeenCalled();
  });

  it("stores nothing the spam check refuses", async () => {
    googleSays({ success: true, action: "comment", score: 0.1 });
    expect(await postComment(idle, form())).toEqual({ status: "failed" });
    expect(create).not.toHaveBeenCalled();
  });

  it("slows an address down after five comments in ten minutes", async () => {
    for (let count = 0; count < 5; count += 1) {
      expect((await postComment(idle, form({ comment: `Comment ${count}` }))).status).toBe("posted");
    }
    expect(await postComment(idle, form())).toEqual({ status: "limited" });
  });

  it("still says posted when the studio's email fails, since the comment is stored", async () => {
    vi.mocked(tellStudio).mockResolvedValue(false);
    expect((await postComment(idle, form())).status).toBe("posted");
  });

  it("fails when Sanity does not store it", async () => {
    create.mockRejectedValue(new Error("403"));
    expect(await postComment(idle, form())).toEqual({ status: "failed" });
    expect(tellStudio).not.toHaveBeenCalled();
  });

  it("refuses every comment on a live site without the write token", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.mocked(commentStore).mockReturnValue(undefined);
    expect(await postComment(idle, form())).toEqual({ status: "failed" });
  });

  it("accepts a comment in local dev without the token, storing nothing", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.mocked(commentStore).mockReturnValue(undefined);
    expect(await postComment(idle, form())).toMatchObject({
      status: "posted",
      comment: { approved: false },
    });
  });
});
