import { beforeEach, describe, expect, it, vi } from "vitest";
import { type ChatEvent, decodeEvents } from "@/lib/chat/events";
import { chatModel } from "@/lib/chat/janice";
import { passesRecaptcha } from "@/lib/guard/verify-recaptcha";
import { POST } from "./route";

const stream = vi.fn();

vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@anthropic-ai/sdk")>();
  class FakeAnthropic {
    static APIError = actual.APIError;
    static RateLimitError = actual.RateLimitError;
    static APIUserAbortError = actual.APIUserAbortError;
    messages = { stream };
  }
  return { ...actual, default: FakeAnthropic };
});
vi.mock("@/lib/chat/load-corpus", () => ({ loadCorpus: vi.fn(async () => "THE PACK") }));
vi.mock("@/lib/guard/verify-recaptcha", () => ({ passesRecaptcha: vi.fn() }));

type Reply = { texts: string[]; stopReason?: string; failWith?: Error };

// A model reply as the SDK streams it: text deltas, then the whole message.
function modelReplies({ texts, stopReason = "end_turn", failWith }: Reply) {
  stream.mockImplementation(() => ({
    async *[Symbol.asyncIterator]() {
      for (const text of texts) {
        yield { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } };
      }
      if (failWith) throw failWith;
    },
    finalMessage: async () => ({
      stop_reason: stopReason,
      usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 4000 },
    }),
    abort: vi.fn(),
  }));
}

// Each test speaks from its own address, so the rate limit starts fresh.
let address = 0;

function ask(body: unknown, ip = `10.0.0.${++address}`) {
  return POST(
    new Request("https://macondogames.com/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    }),
  );
}

const question = { messages: [{ role: "user", text: "When is launch?" }], token: "token" };

async function events(response: Response): Promise<ChatEvent[]> {
  return decodeEvents(`${await response.text()}\n`).events;
}

beforeEach(() => {
  stream.mockReset();
  vi.mocked(passesRecaptcha).mockResolvedValue(true);
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  vi.stubEnv("ANTHROPIC_AUTH_TOKEN", "");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/chat", () => {
  it("streams Janice's reply, asking Haiku with her briefing cached", async () => {
    modelReplies({ texts: ["Release date is ", "TBA."] });

    const response = await ask({
      messages: [
        { role: "user", text: "Hi" },
        { role: "assistant", text: "Summers here." },
        { role: "user", text: "When is launch?" },
      ],
      token: "token",
    });

    expect(response.status).toBe(200);
    expect(await events(response)).toEqual([
      { type: "text", text: "Release date is " },
      { type: "text", text: "TBA." },
      { type: "end", reason: "done" },
    ]);

    const params = stream.mock.calls[0][0];
    expect(params.model).toBe(chatModel);
    expect(params.output_config).toEqual({ effort: "low" });
    expect(params.system[1].text).toContain("THE PACK");
    expect(params.system[1].cache_control).toMatchObject({ type: "ephemeral" });
    expect(params.messages).toEqual([
      { role: "user", content: "Hi" },
      { role: "assistant", content: "Summers here." },
      { role: "user", content: "When is launch?" },
    ]);
    expect(passesRecaptcha).toHaveBeenCalledWith("token", "chat");
  });

  it("says when the model declined, so the panel can answer for her", async () => {
    modelReplies({ texts: [], stopReason: "refusal" });

    expect((await events(await ask(question))).at(-1)).toEqual({ type: "end", reason: "refused" });
  });

  it("says when a reply hit its length cap", async () => {
    modelReplies({ texts: ["A long story"], stopReason: "max_tokens" });

    expect((await events(await ask(question))).at(-1)).toEqual({ type: "end", reason: "cut" });
  });

  it("ends the stream as failed when the model's service fails partway", async () => {
    modelReplies({ texts: ["Release"], failWith: new Error("socket hang up") });

    expect(await events(await ask(question))).toEqual([
      { type: "text", text: "Release" },
      { type: "end", reason: "failed" },
    ]);
  });

  it("refuses a malformed conversation before it costs anything", async () => {
    const response = await ask({ messages: [{ role: "assistant", text: "Hi" }], token: "" });

    expect(response.status).toBe(400);
    expect(stream).not.toHaveBeenCalled();
  });

  it("refuses a message that fails the spam check", async () => {
    vi.mocked(passesRecaptcha).mockResolvedValue(false);

    expect((await ask(question)).status).toBe(403);
    expect(stream).not.toHaveBeenCalled();
  });

  it("stops an address that sends too many messages", async () => {
    modelReplies({ texts: ["Copy."] });
    const statuses = [];
    for (let sent = 0; sent < 21; sent++) {
      statuses.push((await ask(question, "10.9.9.9")).status);
    }

    expect(statuses.slice(0, 20).every((status) => status === 200)).toBe(true);
    expect(statuses[20]).toBe(429);
  });

  it("still stops a visitor who writes a new X-Forwarded-For each time", async () => {
    modelReplies({ texts: ["Copy."] });
    const statuses = [];
    // CloudFront appends the address it saw, and the load balancer its own.
    for (let sent = 0; sent < 21; sent++) {
      statuses.push((await ask(question, `1.1.1.${sent}, 10.8.8.8, 130.176.0.1`)).status);
    }

    expect(statuses[20]).toBe(429);
  });

  it("refuses on the live site when there is no key", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("NODE_ENV", "production");

    expect((await ask(question)).status).toBe(503);
    expect(stream).not.toHaveBeenCalled();
  });

  it("answers with an offline note in development when there is no key", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("NODE_ENV", "development");

    const [first, last] = await events(await ask(question));

    expect(first).toMatchObject({ type: "text", text: expect.stringContaining("offline") });
    expect(last).toEqual({ type: "end", reason: "done" });
    expect(stream).not.toHaveBeenCalled();
  });
});

describe("GET /api/chat", () => {
  it("is not served on the live site", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { GET } = await import("./route");

    expect((await GET(new Request("https://macondogames.com/api/chat?q=hi"))).status).toBe(404);
  });
});
