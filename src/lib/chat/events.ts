// The reply streams back as one JSON event per line: pieces of text as they
// are written, then how the reply ended.

export type ChatEnd =
  // Janice finished.
  | "done"
  // The reply hit its length cap partway.
  | "cut"
  // The model declined the question.
  | "refused"
  // Something failed: the model's service, or the connection to it.
  | "failed";

export type ChatEvent = { type: "text"; text: string } | { type: "end"; reason: ChatEnd };

export function encodeEvent(event: ChatEvent) {
  return `${JSON.stringify(event)}\n`;
}

// Splits what has arrived into whole events, and the start of the next one.
export function decodeEvents(buffer: string): { events: ChatEvent[]; rest: string } {
  const lines = buffer.split("\n");
  const rest = lines.pop() ?? "";
  const events: ChatEvent[] = [];

  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      events.push(JSON.parse(line) as ChatEvent);
    } catch {
      // A line that is not an event is skipped, not fatal.
    }
  }

  return { events, rest };
}
