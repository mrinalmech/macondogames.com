import { describe, expect, it } from "vitest";
import {
  commentsCloseAt,
  commentsOpen,
  defaultCommentSettings,
  readCommentSettings,
} from "./rules";

const post = {
  publishedAt: "2026-12-01T00:00:00.000Z",
  allowComments: null,
  commentsCloseAt: null,
};

describe("when a post takes comments", () => {
  it("is open for good when nothing closes it, including a post from before comments", () => {
    expect(commentsCloseAt(post, defaultCommentSettings)).toBeNull();
    expect(commentsOpen(null, null)).toBe(true);
  });

  it("is closed when the post switches comments off", () => {
    expect(commentsOpen(false, null)).toBe(false);
  });

  it("closes on the earlier of the post's date and the settings' days", () => {
    const settings = { ...defaultCommentSettings, closeAfterDays: 30 };
    expect(commentsCloseAt(post, settings)).toBe("2026-12-31T00:00:00.000Z");
    expect(
      commentsCloseAt({ ...post, commentsCloseAt: "2026-12-10T00:00:00.000Z" }, settings),
    ).toBe("2026-12-10T00:00:00.000Z");
  });

  it("is open until the moment it closes", () => {
    const closes = "2026-12-10T00:00:00.000Z";
    expect(commentsOpen(true, closes, Date.parse(closes) - 1)).toBe(true);
    expect(commentsOpen(true, closes, Date.parse(closes))).toBe(false);
  });
});

describe("the comment settings", () => {
  it("fall back to the defaults when the document is missing or partial", () => {
    expect(readCommentSettings(null)).toEqual(defaultCommentSettings);
    expect(readCommentSettings({ maxLinks: 0 })).toEqual({ ...defaultCommentSettings, maxLinks: 0 });
  });

  it("match words in lower case, without blanks", () => {
    expect(readCommentSettings({ holdWords: [" Casino ", "", null] }).holdWords).toEqual(["casino"]);
  });
});
