import { beforeEach, describe, expect, it, vi } from "vitest";
import { subscribe } from "@/lib/newsletter";
import { joinNewsletter } from "./join-newsletter";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
}));
vi.mock("@/lib/newsletter", () => ({ subscribe: vi.fn() }));

const idle = { status: "idle" } as const;

function form(change: Record<string, string> = {}) {
  const data = new FormData();
  const fields = { email: "  ada@example.com ", "g-recaptcha-response": "token-123", ...change };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

function googleSays(result: object) {
  const fetch = vi.fn(async () => Response.json(result));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const human = { success: true, action: "newsletter", score: 0.9 };

beforeEach(() => {
  vi.mocked(subscribe).mockResolvedValue(true);
  vi.stubEnv("RECAPTCHA_SECRET_KEY", "secret");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("joinNewsletter", () => {
  it("signs up a verified visitor from the home page with the trimmed address", async () => {
    googleSays(human);

    expect(await joinNewsletter(idle, form())).toEqual({ status: "joined" });
    expect(subscribe).toHaveBeenCalledWith("ada@example.com", "home");
  });

  it("answers a filled bot trap as if joined, and signs nobody up", async () => {
    const fetch = googleSays(human);

    expect(await joinNewsletter(idle, form({ website: "http://spam.example" }))).toEqual({
      status: "joined",
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
  });

  it.each([
    ["", "Enter your email."],
    ["ada@", "That email doesn't look right."],
  ])("refuses %j before asking Google", async (email, error) => {
    const fetch = googleSays(human);

    expect(await joinNewsletter(idle, form({ email }))).toEqual({ status: "invalid", error });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses a token made for the contact form", async () => {
    googleSays({ ...human, action: "contact" });

    expect(await joinNewsletter(idle, form())).toEqual({ status: "failed" });
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("refuses a low score", async () => {
    googleSays({ ...human, score: 0.2 });

    expect(await joinNewsletter(idle, form())).toEqual({ status: "failed" });
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("tells the visitor when Kit did not take the address", async () => {
    googleSays(human);
    vi.mocked(subscribe).mockResolvedValue(false);

    expect(await joinNewsletter(idle, form())).toEqual({ status: "failed" });
  });
});
