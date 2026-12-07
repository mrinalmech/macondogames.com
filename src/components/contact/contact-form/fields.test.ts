import { describe, expect, it } from "vitest";
import { emailMax } from "@/lib/email";
import { type Fields, messageMax, messageMin, nameMax, validate } from "./fields";

const good: Fields = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  topic: "press",
  message: "We would like to cover Global Steel in our next issue.",
};

function errorsFor(change: Partial<Fields>) {
  return validate({ ...good, ...change });
}

describe("validate", () => {
  it("accepts a complete message", () => {
    expect(validate(good)).toEqual({});
  });

  it("reports every empty field at once", () => {
    expect(validate({ name: "", email: "", topic: "", message: "" })).toEqual({
      name: "Enter your name.",
      email: "Enter your email so we can reply.",
      topic: "Pick a topic.",
      message: "Write a message.",
    });
  });

  it("treats whitespace as empty", () => {
    expect(errorsFor({ name: "   ", message: " \n\t " })).toEqual({
      name: "Enter your name.",
      message: "Write a message.",
    });
  });

  it("limits the name length", () => {
    expect(errorsFor({ name: "a".repeat(nameMax) })).toEqual({});
    expect(errorsFor({ name: "a".repeat(nameMax + 1) }).name).toBe("Keep it under 100 characters.");
  });

  it.each(["ada", "ada@", "ada@example", "@example.com", "ada @example.com", "ada@exa mple.com"])(
    "refuses the email %j",
    (email) => {
      expect(errorsFor({ email }).email).toBe("That email doesn't look right.");
    },
  );

  it("refuses an email longer than the standard allows", () => {
    const email = `${"a".repeat(emailMax - "@example.com".length + 1)}@example.com`;
    expect(errorsFor({ email }).email).toBe("That email doesn't look right.");
  });

  it("only takes one of the listed topics", () => {
    for (const topic of ["press", "business", "support", "other"]) {
      expect(errorsFor({ topic })).toEqual({});
    }
    expect(errorsFor({ topic: "jobs" }).topic).toBe("Pick a topic.");
  });

  it("counts the message length after trimming", () => {
    const short = "x".repeat(messageMin - 1);
    expect(errorsFor({ message: `   ${short}   ` }).message).toBe("Write at least 20 characters.");
    expect(errorsFor({ message: "x".repeat(messageMin) })).toEqual({});
    expect(errorsFor({ message: "x".repeat(messageMax) })).toEqual({});
    expect(errorsFor({ message: "x".repeat(messageMax + 1) }).message).toBe(
      "Keep it under 5000 characters.",
    );
  });
});
