import { describe, expect, it } from "vitest";
import { defaultCommentSettings } from "@/lib/comments/rules";
import type { Fields } from "./fields";
import { countLinks, decide, holdReason } from "./moderation";

const fields: Fields = {
  name: "Ada",
  email: "ada@example.com",
  url: "",
  comment: "Great post.",
};
const settings = { ...defaultCommentSettings, holdWords: ["casino", "spam@example.com"] };

describe("which comments wait for approval", () => {
  it("posts a returning commenter's comment at once", () => {
    expect(decide({ fields, settings, returning: true })).toEqual({
      status: "approved",
      heldFor: null,
    });
  });

  it("holds a first comment from an address", () => {
    expect(decide({ fields, settings, returning: false })).toEqual({
      status: "pending",
      heldFor: "first comment from this address",
    });
  });

  it("holds every comment when automatic approval is off", () => {
    expect(
      decide({ fields, settings: { ...settings, autoApprove: false }, returning: true }).status,
    ).toBe("pending");
  });

  it("holds a returning commenter past the link limit", () => {
    const linky = {
      ...fields,
      comment: "See https://a.example, http://b.example and www.c.example",
    };
    expect(countLinks(linky.comment)).toBe(3);
    expect(decide({ fields: linky, settings, returning: true })).toEqual({
      status: "pending",
      heldFor: "3 links, more than 2",
    });
  });

  it("holds a word on the list, in any field and any case", () => {
    expect(holdReason({ ...fields, comment: "Best CASINO bonus" }, settings)).toBe(
      'contains "casino"',
    );
    expect(holdReason({ ...fields, email: "spam@example.com" }, settings)).toBe(
      'contains "spam@example.com"',
    );
    expect(decide({ fields: { ...fields, name: "Casino King" }, settings, returning: true }).status).toBe(
      "pending",
    );
  });
});
