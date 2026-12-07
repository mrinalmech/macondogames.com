import { beforeEach, describe, expect, it, vi } from "vitest";
import { subscribe } from "./newsletter";

function kitSays(...statuses: number[]) {
  const fetch = vi.fn(async () => {
    const status = statuses.shift() ?? 201;
    return new Response(status < 300 ? "{}" : '{"errors":["nope"]}', { status });
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function call(fetch: ReturnType<typeof kitSays>, index: number) {
  const [url, init] = fetch.mock.calls[index] as unknown as [
    string,
    { headers: Record<string, string>; body: string },
  ];
  return { url, key: init.headers["X-Kit-Api-Key"], body: JSON.parse(init.body) };
}

beforeEach(() => {
  vi.stubEnv("KIT_API_KEY", "kit-key");
  vi.stubEnv("KIT_FORM_ID", "123");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("subscribe", () => {
  it("creates the address unconfirmed, then adds it to the double opt-in form", async () => {
    const fetch = kitSays(201, 201);

    expect(await subscribe("ada@example.com", "home")).toBe(true);

    expect(call(fetch, 0)).toEqual({
      url: "https://api.kit.com/v4/subscribers",
      key: "kit-key",
      body: { email_address: "ada@example.com", state: "inactive" },
    });
    expect(call(fetch, 1)).toEqual({
      url: "https://api.kit.com/v4/forms/123/subscribers",
      key: "kit-key",
      body: { email_address: "ada@example.com", referrer: "https://macondogames.com/" },
    });
  });

  it("records the contact page as the referrer for a contact form sign-up", async () => {
    const fetch = kitSays(200, 200);

    expect(await subscribe("ada@example.com", "contact")).toBe(true);
    expect(call(fetch, 1).body.referrer).toBe("https://macondogames.com/contact");
  });

  it("fails when Kit refuses the address", async () => {
    const fetch = kitSays(422);

    expect(await subscribe("ada@example.com", "home")).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("fails when Kit refuses the form, such as an archived one", async () => {
    kitSays(201, 422);
    expect(await subscribe("ada@example.com", "home")).toBe(false);
  });

  it("fails when Kit cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await subscribe("ada@example.com", "home")).toBe(false);
  });

  it("only notes the sign-up in development when Kit is not set up", async () => {
    vi.stubEnv("KIT_API_KEY", "");
    vi.stubEnv("NODE_ENV", "development");
    const fetch = kitSays();

    expect(await subscribe("ada@example.com", "home")).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("fails in production when Kit is not set up", async () => {
    vi.stubEnv("KIT_FORM_ID", "");
    vi.stubEnv("NODE_ENV", "production");
    const fetch = kitSays();

    expect(await subscribe("ada@example.com", "home")).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});
