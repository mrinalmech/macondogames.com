import { describe, expect, it } from "vitest";
import { commentMax, type Fields, nameMax, validate } from "./fields";

const good: Fields = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  comment: "Love the parallax in the second level.",
};

describe("a comment's fields", () => {
  it("accepts a name, an email, and a comment", () => {
    expect(validate(good)).toEqual({});
  });

  it("asks for a name, an email, and some words", () => {
    expect(validate({ name: " ", email: "", comment: " " })).toEqual({
      name: "Enter your name.",
      email: "Enter your email.",
      comment: "Write a comment.",
    });
  });

  it("holds the name and the comment to their limits", () => {
    expect(validate({ ...good, name: "a".repeat(nameMax + 1) }).name).toBeDefined();
    expect(validate({ ...good, comment: "x" }).comment).toBe("Write at least 2 characters.");
    expect(validate({ ...good, comment: "x".repeat(commentMax + 1) }).comment).toBe(
      `Keep it under ${commentMax} characters.`,
    );
  });

  it("refuses an email that is not one", () => {
    expect(validate({ ...good, email: "ada@" }).email).toBe("That email doesn't look right.");
  });
});
