import { beforeEach, describe, expect, it, vi } from "vitest";
import { subscribe } from "@/lib/newsletter";
import { deliver } from "./deliver";
import { sendMessage } from "./send-message";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }),
}));
vi.mock("./deliver", () => ({ deliver: vi.fn() }));
vi.mock("@/lib/newsletter", () => ({ subscribe: vi.fn() }));

const idle = { status: "idle" } as const;

function form(change: Record<string, string> = {}) {
  const data = new FormData();
  const fields = {
    name: "  Ada Lovelace ",
    email: "ada@example.com",
    topic: "press",
    message: "We would like to cover Global Steel in our next issue.",
    "g-recaptcha-response": "token-123",
    ...change,
  };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

function googleSays(result: object, status = 200) {
  const fetch = vi.fn(async () => Response.json(result, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const human = { success: true, action: "contact", score: 0.9 };

beforeEach(() => {
  vi.mocked(deliver).mockResolvedValue(true);
  vi.mocked(subscribe).mockResolvedValue(true);
  vi.stubEnv("RECAPTCHA_SECRET_KEY", "secret");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("sendMessage", () => {
  it("verifies a real visitor and hands over the trimmed fields", async () => {
    const fetch = googleSays(human);

    expect(await sendMessage(idle, form())).toEqual({ status: "sent" });

    const [url, init] = fetch.mock.calls[0] as unknown as [string, { body: URLSearchParams }];
    expect(url).toBe("https://www.google.com/recaptcha/api/siteverify");
    expect(Object.fromEntries(init.body)).toEqual({
      secret: "secret",
      response: "token-123",
      remoteip: "203.0.113.7",
    });
    expect(deliver).toHaveBeenCalledWith({
      name: "Ada Lovelace",
      email: "ada@example.com",
      topic: "press",
      message: "We would like to cover Global Steel in our next issue.",
    });
  });

  it("answers a filled bot trap as if sent, and sends nothing", async () => {
    const fetch = googleSays(human);

    expect(await sendMessage(idle, form({ website: "http://spam.example" }))).toEqual({
      status: "sent",
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(deliver).not.toHaveBeenCalled();
  });

  it("returns field errors before asking Google", async () => {
    const fetch = googleSays(human);

    expect(await sendMessage(idle, form({ email: "nope", topic: "jobs" }))).toEqual({
      status: "invalid",
      errors: { email: "That email doesn't look right.", topic: "Pick a topic." },
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ["a low score", { ...human, score: 0.3 }],
    ["no score", { success: true, action: "contact" }],
    ["a token made for another action", { ...human, action: "login" }],
    ["a failed check", { ...human, success: false }],
  ])("refuses %s", async (_, result) => {
    googleSays(result);

    expect(await sendMessage(idle, form())).toEqual({ status: "failed", reason: "unverified" });
    expect(deliver).not.toHaveBeenCalled();
  });

  it("accepts a score right at the cutoff", async () => {
    googleSays({ ...human, score: 0.5 });
    expect(await sendMessage(idle, form())).toEqual({ status: "sent" });
  });

  it("refuses when Google cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await sendMessage(idle, form())).toEqual({ status: "failed", reason: "unverified" });
  });

  it("refuses when Google answers with an error status", async () => {
    googleSays(human, 500);
    expect(await sendMessage(idle, form())).toEqual({ status: "failed", reason: "unverified" });
  });

  it("refuses a message with no token", async () => {
    const fetch = googleSays(human);
    expect(await sendMessage(idle, form({ "g-recaptcha-response": "" }))).toEqual({
      status: "failed",
      reason: "unverified",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("skips the check in development when there is no secret", async () => {
    vi.stubEnv("RECAPTCHA_SECRET_KEY", "");
    vi.stubEnv("NODE_ENV", "development");
    const fetch = googleSays(human);

    expect(await sendMessage(idle, form({ "g-recaptcha-response": "" }))).toEqual({
      status: "sent",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses every message in production when the secret is missing", async () => {
    vi.stubEnv("RECAPTCHA_SECRET_KEY", "");
    vi.stubEnv("NODE_ENV", "production");
    googleSays(human);

    expect(await sendMessage(idle, form())).toEqual({ status: "failed", reason: "unverified" });
    expect(deliver).not.toHaveBeenCalled();
  });

  it("tells the visitor when the email could not be sent", async () => {
    googleSays(human);
    vi.mocked(deliver).mockResolvedValue(false);

    expect(await sendMessage(idle, form())).toEqual({ status: "failed", reason: "unsent" });
  });

  it("signs nobody up when the newsletter box is left unticked", async () => {
    googleSays(human);

    expect(await sendMessage(idle, form())).toEqual({ status: "sent" });
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("signs the visitor up from the contact page when they tick the box", async () => {
    googleSays(human);

    expect(await sendMessage(idle, form({ newsletter: "yes" }))).toEqual({
      status: "sent",
      newsletter: "pending",
    });
    expect(subscribe).toHaveBeenCalledWith("ada@example.com", "contact");
  });

  it("still reports the message sent when the sign-up fails", async () => {
    googleSays(human);
    vi.mocked(subscribe).mockResolvedValue(false);

    expect(await sendMessage(idle, form({ newsletter: "yes" }))).toEqual({
      status: "sent",
      newsletter: "failed",
    });
  });

  it("signs nobody up when the message itself could not be sent", async () => {
    googleSays(human);
    vi.mocked(deliver).mockResolvedValue(false);

    expect(await sendMessage(idle, form({ newsletter: "yes" }))).toEqual({
      status: "failed",
      reason: "unsent",
    });
    expect(subscribe).not.toHaveBeenCalled();
  });
});
