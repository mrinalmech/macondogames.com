import { beforeEach, describe, expect, it, vi } from "vitest";
import { deliver } from "./deliver";
import type { Fields } from "./fields";

const send = vi.hoisted(() => vi.fn());

vi.mock("@aws-sdk/client-sesv2", () => ({
  SESv2Client: class {
    send = send;
  },
  SendEmailCommand: class {
    constructor(readonly input: unknown) {}
  },
}));

const fields: Fields = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  topic: "business",
  message: "We publish run-and-gun games.\nCan we talk?",
};

type Sent = {
  FromEmailAddress: string;
  Destination: { ToAddresses: string[] };
  ReplyToAddresses: string[];
  Content: { Simple: { Subject: { Data: string }; Body: { Text: { Data: string } } } };
};

function sent() {
  return (send.mock.calls[0][0] as { input: Sent }).input;
}

beforeEach(() => {
  send.mockReset().mockResolvedValue({});
  vi.stubEnv("CONTACT_TO", "studio@example.com");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("deliver", () => {
  it("emails the studio, with replies going to the visitor", async () => {
    expect(await deliver(fields)).toBe(true);

    const email = sent();
    expect(email.FromEmailAddress).toBe("Macondo Games Contact <contact@macondogames.com>");
    expect(email.Destination.ToAddresses).toEqual(["studio@example.com"]);
    expect(email.ReplyToAddresses).toEqual(["ada@example.com"]);
    expect(email.Content.Simple.Subject.Data).toBe(
      "[Business / publishing] Ada Lovelace — macondogames.com",
    );
    expect(email.Content.Simple.Body.Text.Data).toBe(
      [
        "Name: Ada Lovelace",
        "Email: ada@example.com",
        "Topic: Business / publishing",
        "",
        "We publish run-and-gun games.\nCan we talk?",
      ].join("\n"),
    );
  });

  it("keeps line breaks in the name out of the subject", async () => {
    await deliver({ ...fields, name: "Ada\r\nBcc: victim@example.com\t" });

    const subject = sent().Content.Simple.Subject.Data;
    expect(subject).not.toMatch(/[\r\n\t]/);
    expect(subject).toBe("[Business / publishing] Ada Bcc: victim@example.com — macondogames.com");
  });

  it("sends to every address in the list", async () => {
    vi.stubEnv("CONTACT_TO", " a@example.com, ,b@example.com ,");
    await deliver(fields);
    expect(sent().Destination.ToAddresses).toEqual(["a@example.com", "b@example.com"]);
  });

  it("reports failure when SES refuses the message", async () => {
    send.mockRejectedValue(new Error("AccessDenied"));
    expect(await deliver(fields)).toBe(false);
  });

  it("accepts without emailing in development when there are no recipients", async () => {
    vi.stubEnv("CONTACT_TO", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(await deliver(fields)).toBe(true);
    expect(send).not.toHaveBeenCalled();
  });

  it("fails in production when there are no recipients", async () => {
    vi.stubEnv("CONTACT_TO", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(await deliver(fields)).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});
