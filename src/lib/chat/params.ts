import type Anthropic from "@anthropic-ai/sdk";
import { chatModel, instructions, replyTokens } from "./janice";
import type { ChatTurn } from "./request";

// The request Janice's reply is written from. The route sends it, and
// scripts/chat-eval.mts sends the same one, so a test run asks what the
// site asks.
export function replyParams(corpus: string, messages: ChatTurn[]) {
  return {
    model: chatModel,
    max_tokens: replyTokens,
    output_config: { effort: "low" },
    system: [
      { type: "text", text: instructions },
      {
        type: "text",
        text: `# Briefing\n\n${corpus}`,
        // Questions can be far apart, so the pack is kept for an hour.
        cache_control: { type: "ephemeral", ttl: "1h" },
      },
    ],
    messages: messages.map((turn) => ({ role: turn.role, content: turn.text })),
  } satisfies Anthropic.MessageCreateParamsNonStreaming;
}
