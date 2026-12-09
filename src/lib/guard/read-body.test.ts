import { describe, expect, it } from "vitest";
import { readBody } from "./read-body";

// A body sent in pieces with no Content-Length, as a chunked upload is.
function streamed(...pieces: string[]) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const piece of pieces) controller.enqueue(encoder.encode(piece));
      controller.close();
    },
  });
  return new Request("https://macondogames.com/api", { method: "POST", body, duplex: "half" } as RequestInit);
}

describe("readBody", () => {
  it("reads a body within the limit", async () => {
    expect(await readBody(streamed("{\"a\":", "1}"), 16)).toBe('{"a":1}');
  });

  it("refuses a body that runs past the limit without Content-Length", async () => {
    expect(await readBody(streamed("x".repeat(10), "x".repeat(10)), 16)).toBeNull();
  });

  it("refuses a stated Content-Length past the limit before reading", async () => {
    const request = new Request("https://macondogames.com/api", {
      method: "POST",
      headers: { "content-length": "999" },
      body: "x",
    });
    expect(await readBody(request, 16)).toBeNull();
  });

  it("reads multi-byte text whole", async () => {
    expect(await readBody(streamed("Jan", "ice — ✓"), 64)).toBe("Janice — ✓");
  });
});
