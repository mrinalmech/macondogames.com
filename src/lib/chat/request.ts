// The rules a chat request has to meet before it costs anything. The panel
// keeps to them, so only a hand-made request is refused.

export type ChatTurn = { role: "user" | "assistant"; text: string };

export type ChatRequest = {
  messages: ChatTurn[];
  token: string;
};

// What the visitor can type in one message. The panel's field stops here.
export const messageMax = 500;
// Janice's own replies come back in the history. Hers are capped at
// replyTokens (about 4,000 characters), and this leaves a margin. The visitor's
// browser sends them, so a longer one is made up and would only pad the bill.
export const replyMax = 5000;
// The longest conversation the panel sends. Past this, its oldest turns stay
// on screen but are not sent.
export const historyMax = 12;
// A request carrying more than this is refused outright.
const turnsMax = 60;

export function lastTurns(messages: ChatTurn[], count = historyMax) {
  const kept = messages.slice(-count);
  // A conversation sent to the model starts with the visitor.
  while (kept.length > 0 && kept[0].role !== "user") kept.shift();
  return kept;
}

function isTurn(value: unknown): value is ChatTurn {
  if (typeof value !== "object" || value === null) return false;
  const turn = value as Record<string, unknown>;
  return (turn.role === "user" || turn.role === "assistant") && typeof turn.text === "string";
}

// The request as the server will use it: the recent turns, trimmed, or the
// reason it was refused.
export function readChatRequest(
  body: unknown,
): { ok: true; request: ChatRequest } | { ok: false; error: string } {
  if (typeof body !== "object" || body === null) return { ok: false, error: "Not a chat request." };
  const { messages, token } = body as Record<string, unknown>;

  if (typeof token !== "string") return { ok: false, error: "Missing token." };
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > turnsMax) {
    return { ok: false, error: "No messages, or too many." };
  }
  if (!messages.every(isTurn)) return { ok: false, error: "A message is malformed." };

  const turns = messages.map((turn) => ({ role: turn.role, text: turn.text.trim() }));
  for (const [index, turn] of turns.entries()) {
    if (!turn.text) return { ok: false, error: "A message is empty." };
    const max = turn.role === "user" ? messageMax : replyMax;
    if (turn.text.length > max) return { ok: false, error: "A message is too long." };
    if (index > 0 && turns[index - 1].role === turn.role) {
      return { ok: false, error: "Messages must take turns." };
    }
  }
  if (turns.at(-1)?.role !== "user") return { ok: false, error: "The last message must be the visitor's." };

  return { ok: true, request: { messages: lastTurns(turns), token } };
}
