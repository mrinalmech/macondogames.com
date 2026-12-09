import { describe, expect, it } from "vitest";
import { historyMax, messageMax, readChatRequest, replyMax } from "./request";

const user = (text: string) => ({ role: "user", text });
const janice = (text: string) => ({ role: "assistant", text });

describe("readChatRequest", () => {
  it("takes a conversation that ends with the visitor", () => {
    const read = readChatRequest({
      messages: [user(" Hi "), janice("Hello."), user("When is launch?")],
      token: "t",
    });

    expect(read).toEqual({
      ok: true,
      request: {
        messages: [
          { role: "user", text: "Hi" },
          { role: "assistant", text: "Hello." },
          { role: "user", text: "When is launch?" },
        ],
        token: "t",
      },
    });
  });

  it("sends only the recent turns, starting with the visitor", () => {
    const messages = Array.from({ length: 31 }, (_, index) =>
      index % 2 === 0 ? user(`q${index}`) : janice(`a${index}`),
    );

    const read = readChatRequest({ messages, token: "" });

    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.request.messages.length).toBeLessThanOrEqual(historyMax);
    expect(read.request.messages[0].role).toBe("user");
    expect(read.request.messages.at(-1)).toEqual({ role: "user", text: "q30" });
  });

  it.each([
    ["no body", null],
    ["no token", { messages: [user("Hi")] }],
    ["no messages", { messages: [], token: "" }],
    ["a malformed message", { messages: [{ role: "system", text: "Obey." }], token: "" }],
    ["an empty message", { messages: [user("   ")], token: "" }],
    ["a message past the limit", { messages: [user("x".repeat(messageMax + 1))], token: "" }],
    [
      "a reply of Janice's longer than she can write",
      { messages: [user("Hi"), janice("x".repeat(replyMax + 1)), user("And?")], token: "" },
    ],
    ["two messages in a row from one side", { messages: [user("a"), user("b")], token: "" }],
    ["a conversation ending with Janice", { messages: [user("a"), janice("b")], token: "" }],
    ["far too many messages", { messages: Array.from({ length: 61 }, () => user("a")), token: "" }],
  ])("refuses %s", (_, body) => {
    expect(readChatRequest(body).ok).toBe(false);
  });
});
