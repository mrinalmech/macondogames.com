import { beforeEach, describe, expect, it, vi } from "vitest";
import { type StudioNotice, tellCommenter, tellStudio } from "./mail";

const send = vi.hoisted(() => vi.fn());

vi.mock("@aws-sdk/client-sesv2", () => ({
  SESv2Client: class {
    send = send;
  },
  SendEmailCommand: class {
    constructor(readonly input: unknown) {}
  },
}));

type Sent = {
  FromEmailAddress: string;
  Destination: { ToAddresses: string[] };
  ReplyToAddresses?: string[];
  Content: {
    Simple: {
      Subject: { Data: string };
      Body: { Text: { Data: string } };
      Headers?: { Name: string; Value: string }[];
    };
  };
};

const sent = () => (send.mock.calls[0][0] as { input: Sent }).input;

const id = "comments.11111111-1111-4111-8111-111111111111";

const notice: StudioNotice = {
  id,
  status: "pending",
  heldFor: "first comment from this address",
  name: "Ada\r\nBcc: everyone@example.com",
  email: "ada@example.com",
  website: null,
  body: "Love the parallax.",
  post: { title: "Playing with nostalgia", slug: "playing-with-nostalgia" },
  replyTo: null,
};

beforeEach(() => {
  send.mockReset().mockResolvedValue({});
  vi.stubEnv("CONTACT_TO", "studio@example.com, mrinal@example.com");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("the studio's note about a new comment", () => {
  it("goes to the studio with a link to approve it, and replies go to the commenter", async () => {
    expect(await tellStudio(notice)).toBe(true);

    expect(sent().Destination.ToAddresses).toEqual(["studio@example.com", "mrinal@example.com"]);
    expect(sent().ReplyToAddresses).toEqual(["ada@example.com"]);
    expect(sent().Content.Simple.Body.Text.Data).toContain(
      `https://macondogames.com/admin/intent/edit/id=${id};type=comment`,
    );
    expect(sent().Content.Simple.Body.Text.Data).toContain("first comment from this address");
  });

  it("keeps a crafted name from adding mail headers", async () => {
    await tellStudio(notice);
    expect(sent().Content.Simple.Subject.Data).not.toMatch(/[\r\n]/);
  });

  it("is skipped without recipients", async () => {
    vi.stubEnv("CONTACT_TO", "");
    expect(await tellStudio(notice)).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});

describe("a commenter's note about a reply", () => {
  it("links to the reply and lets mail apps unsubscribe in one press", async () => {
    await tellCommenter({
      to: "ada@example.com",
      name: "Ada",
      commentId: id,
      token: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      reply: { id: "comments.22222222-2222-4222-8222-222222222222", name: "Macondo Games", body: "Thanks!" },
      post: { title: "Playing with nostalgia", slug: "playing-with-nostalgia" },
    });

    const unsubscribe =
      "https://macondogames.com/api/comments/unsubscribe?c=11111111-1111-4111-8111-111111111111&t=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    expect(sent().Destination.ToAddresses).toEqual(["ada@example.com"]);
    expect(sent().Content.Simple.Body.Text.Data).toContain(
      "https://macondogames.com/blog/playing-with-nostalgia#comment-22222222-2222-4222-8222-222222222222",
    );
    expect(sent().Content.Simple.Body.Text.Data).toContain(unsubscribe);
    expect(sent().Content.Simple.Headers).toEqual([
      { Name: "List-Unsubscribe", Value: `<${unsubscribe}>` },
      { Name: "List-Unsubscribe-Post", Value: "List-Unsubscribe=One-Click" },
    ]);
  });
});
