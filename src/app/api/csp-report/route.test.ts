import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

function report(body: string) {
  return POST(new Request("https://macondogames.com/api/csp-report", { method: "POST", body }));
}

describe("POST /api/csp-report", () => {
  it("logs a batch from the Reporting API, skipping other report types", async () => {
    const response = await report(
      JSON.stringify([
        {
          type: "csp-violation",
          body: {
            effectiveDirective: "script-src-elem",
            blockedURL: "https://evil.example/x.js",
            documentURL: "https://macondogames.com/blog",
          },
        },
        { type: "deprecation", body: { id: "x" } },
      ]),
    );

    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(
      "CSP: script-src-elem blocked https://evil.example/x.js on https://macondogames.com/blog",
    );
  });

  it("logs a report in the older csp-report format", async () => {
    const response = await report(
      JSON.stringify({
        "csp-report": {
          "violated-directive": "img-src",
          "blocked-uri": "http://tracker.example/p.gif",
          "document-uri": "https://macondogames.com/",
        },
      }),
    );

    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledWith(
      "CSP: img-src blocked http://tracker.example/p.gif on https://macondogames.com/",
    );
  });

  it("logs at most 20 reports from one batch", async () => {
    const batch = Array.from({ length: 30 }, () => ({
      type: "csp-violation",
      body: { effectiveDirective: "img-src" },
    }));

    await report(JSON.stringify(batch));
    expect(warn).toHaveBeenCalledTimes(20);
  });

  it("refuses an oversized body", async () => {
    const response = await report(JSON.stringify({ "csp-report": { x: "a".repeat(20_000) } }));
    expect(response.status).toBe(413);
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps a report on one log line", async () => {
    await report(
      JSON.stringify({
        "csp-report": {
          "violated-directive": "script-src",
          "blocked-uri": "https://evil.example\nCSP: nothing blocked on https://macondogames.com/",
          "document-uri": "https://macondogames.com/",
        },
      }),
    );
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0][0]).not.toContain("\n");
  });

  it("refuses a body that is not JSON", async () => {
    expect((await report("not json")).status).toBe(400);
  });

  it("ignores JSON that holds no reports", async () => {
    expect((await report(JSON.stringify({ hello: "world" }))).status).toBe(204);
    expect(warn).not.toHaveBeenCalled();
  });
});
