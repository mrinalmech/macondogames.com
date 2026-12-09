"use server";

import { subscribe } from "@/lib/newsletter";
import { recaptchaActions } from "@/lib/guard/recaptcha";
import { passesRecaptcha } from "@/lib/guard/verify-recaptcha";
import { emailError } from "./email-error";

export type JoinState =
  | { status: "idle" }
  | { status: "invalid"; error: string }
  // The spam check refused the address, or Kit did not take it.
  | { status: "failed" }
  // Kit is sending the confirmation email.
  | { status: "joined" };

export async function joinNewsletter(_previous: JoinState, formData: FormData): Promise<JoinState> {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };

  // The hidden website field is a bot trap. Anything in it gets the same
  // answer as a real sign-up, so a bot learns nothing.
  if (text("website")) return { status: "joined" };

  const email = text("email").trim();
  const error = emailError(email);
  if (error) return { status: "invalid", error };

  if (!(await passesRecaptcha(text("g-recaptcha-response"), recaptchaActions.newsletter))) {
    return { status: "failed" };
  }

  return (await subscribe(email, "home")) ? { status: "joined" } : { status: "failed" };
}
