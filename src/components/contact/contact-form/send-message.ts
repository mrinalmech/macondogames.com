"use server";

import { subscribe } from "@/lib/newsletter";
import { recaptchaActions } from "@/lib/guard/recaptcha";
import { passesRecaptcha } from "@/lib/guard/verify-recaptcha";
import { type FieldErrors, fieldNames, type Fields, validate } from "./fields";
import { deliver } from "./deliver";

export type SendState =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors }
  // The spam check refused the message, or SES did not take it. Either
  // way the visitor is shown the studio email instead.
  | { status: "failed"; reason: "unverified" | "unsent" }
  // newsletter is set when the visitor ticked the box: "pending" while Kit
  // sends the confirmation email, "failed" when Kit did not take the address.
  | { status: "sent"; newsletter?: "pending" | "failed" };

export async function sendMessage(_previous: SendState, formData: FormData): Promise<SendState> {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };

  // The hidden website field is a bot trap. Anything in it gets the same
  // answer as a real message, so a bot learns nothing.
  if (text("website")) return { status: "sent" };

  const fields = Object.fromEntries(
    fieldNames.map((name) => [name, text(name).trim()]),
  ) as Fields;
  const errors = validate(fields);
  if (Object.keys(errors).length > 0) return { status: "invalid", errors };

  if (!(await passesRecaptcha(text("g-recaptcha-response"), recaptchaActions.contact))) {
    return { status: "failed", reason: "unverified" };
  }

  if (!(await deliver(fields))) return { status: "failed", reason: "unsent" };

  // The message is the point of the form. A sign-up that fails still leaves
  // it sent, and the visitor is told about the sign-up on its own.
  if (formData.get("newsletter") === "yes") {
    return {
      status: "sent",
      newsletter: (await subscribe(fields.email, "contact")) ? "pending" : "failed",
    };
  }

  return { status: "sent" };
}
