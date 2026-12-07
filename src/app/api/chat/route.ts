import Anthropic from "@anthropic-ai/sdk";
import { type ChatEnd, type ChatEvent, encodeEvent } from "@/lib/chat/events";
import { loadCorpus } from "@/lib/chat/load-corpus";
import { replyParams } from "@/lib/chat/params";
import { createRateLimit } from "@/lib/chat/rate-limit";
import { readChatRequest } from "@/lib/chat/request";
import { recaptchaActions } from "@/lib/recaptcha";
import { passesRecaptcha } from "@/lib/verify-recaptcha";

// Janice answers here. The panel posts the conversation, and her reply
// streams back as it is written (lib/chat/events.ts).

// Messages per visitor address, per task. See lib/chat/rate-limit.ts.
const allow = createRateLimit({ limit: 20, windowMs: 10 * 60 * 1000 });
// A real conversation is a few kilobytes.
const bodyMax = 64 * 1024;
// Haiku's price goes up past 100K tokens of prompt. This warns well before.
const promptWarnTokens = 85_000;

// What Janice says when this server has no key for the model. Only local
// development gets here; the live site refuses instead.
const offline =
  "Comms are offline on this machine, operative. Set ANTHROPIC_API_KEY in .env.local to bring me online.";

// English runs near four characters a token. Close enough to watch the size.
function roughTokens(text: string) {
  return Math.round(text.length / 4).toLocaleString("en");
}

let client: Anthropic | undefined;

function hasCredentials() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

function clientIp(request: Request) {
  return (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
}

function streamOf(write: (send: (text: string) => void) => Promise<ChatEnd>, onCancel?: () => void) {
  const encoder = new TextEncoder();
  // Set when the visitor closes the panel or leaves mid-reply.
  let gone = false;

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const push = (event: ChatEvent) => {
        if (!gone) controller.enqueue(encoder.encode(encodeEvent(event)));
      };
      const reason = await write((text) => push({ type: "text", text }));
      push({ type: "end", reason });
      if (!gone) controller.close();
    },
    cancel() {
      gone = true;
      onCancel?.();
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function endOf(stopReason: string | null): ChatEnd {
  if (stopReason === "refusal") return "refused";
  if (stopReason === "max_tokens") return "cut";
  return "done";
}

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > bodyMax) {
    return Response.json({ error: "Too long." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Not JSON." }, { status: 400 });
  }

  const read = readChatRequest(body);
  if (!read.ok) return Response.json({ error: read.error }, { status: 400 });
  const { messages, token } = read.request;

  if (!allow(clientIp(request))) {
    return Response.json({ error: "Too many messages." }, { status: 429 });
  }

  if (!(await passesRecaptcha(token, recaptchaActions.chat))) {
    return Response.json({ error: "Failed the spam check." }, { status: 403 });
  }

  if (!hasCredentials() && process.env.NODE_ENV === "production") {
    console.error("Chat: ANTHROPIC_API_KEY is not set.");
    return Response.json({ error: "Chat is offline." }, { status: 503 });
  }

  const corpus = await loadCorpus();

  if (!hasCredentials()) {
    // Still builds the pack, so its size can be checked before there is a key.
    return streamOf(async (send) => {
      send(`${offline} Briefing on file: about ${roughTokens(corpus)} tokens.`);
      return "done";
    });
  }

  client ??= new Anthropic({ timeout: 30_000 });

  const stream = client.messages.stream(replyParams(corpus, messages));

  return streamOf(
    async (send) => {
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            send(event.delta.text);
          }
        }
        const reply = await stream.finalMessage();
        const { usage } = reply;
        const prompt =
          usage.input_tokens +
          (usage.cache_read_input_tokens ?? 0) +
          (usage.cache_creation_input_tokens ?? 0);
        // Counts only, never the conversation, so the log holds nothing personal.
        console.info(
          `Chat: ${prompt} prompt tokens (${usage.cache_read_input_tokens ?? 0} from cache), ${usage.output_tokens} out, ${reply.stop_reason}.`,
        );
        if (prompt > promptWarnTokens) {
          console.warn(
            `Chat: the prompt is ${prompt} tokens. Past 100K, Haiku costs five times as much: trim the knowledge pack.`,
          );
        }
        return endOf(reply.stop_reason);
      } catch (error) {
        if (error instanceof Anthropic.APIUserAbortError) return "failed";
        if (error instanceof Anthropic.RateLimitError) {
          console.error("Chat: the model's rate limit was hit.");
        } else if (error instanceof Anthropic.APIError) {
          console.error(`Chat: the model answered ${error.status}.`, error.message);
        } else {
          console.error("Chat: the reply failed.", error);
        }
        return "failed";
      }
    },
    () => stream.abort(),
  );
}

// In development only: the exact request the site would send for one
// question, so scripts/chat-eval.mjs can ask the model what visitors ask.
export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response(null, { status: 404 });

  const question = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json(replyParams(await loadCorpus(), [{ role: "user", text: question }]));
}
