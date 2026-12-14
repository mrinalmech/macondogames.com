import { describe, expect, it } from "vitest";
import { commentMax, type Fields, isWebsite, nameMax, normalizeWebsite, validate } from "./fields";

const good: Fields = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  url: "",
  comment: "Love the parallax in the second level.",
};

describe("a comment's fields", () => {
  it("accepts a comment with no website", () => {
    expect(validate(good)).toEqual({});
  });

  it("asks for a name, an email, and some words", () => {
    expect(validate({ name: " ", email: "", url: "", comment: " " })).toEqual({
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

  it("takes a website typed without its scheme", () => {
    expect(validate({ ...good, url: "ada.example/blog" })).toEqual({});
    expect(normalizeWebsite(" ada.example/blog ")).toBe("https://ada.example/blog");
    expect(normalizeWebsite("http://ada.example")).toBe("http://ada.example");
  });

  // The name links to the website on every reader's screen.
  it("refuses a website that would run script or is not on the web", () => {
    expect(isWebsite(normalizeWebsite("javascript:alert(1)"))).toBe(false);
    expect(isWebsite(normalizeWebsite("data:text/html,hi"))).toBe(false);
    expect(isWebsite(normalizeWebsite("localhost"))).toBe(false);
    expect(validate({ ...good, url: "javascript:alert(1)" }).url).toBe(
      "That website doesn't look right.",
    );
  });
});
