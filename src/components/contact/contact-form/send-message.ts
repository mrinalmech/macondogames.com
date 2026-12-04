"use server";

import { headers } from "next/headers";
import { type FieldErrors, fieldNames, type Fields, validate } from "./fields";
import { deliver } from "./deliver";
import { recaptchaAction, recaptchaMinScore } from "./recaptcha";

export type SendState =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors }
  // The spam check refused the message, or SES did not take it. Either
  // way the visitor is shown the studio email instead.
  | { status: "failed"; reason: "unverified" | "unsent" }
  | { status: "sent" };

const verifyUrl = "https://www.google.com/recaptcha/api/siteverify";

async function clientIp() {
  const forwarded = (await headers()).get("x-forwarded-for") ?? "";
  return forwarded.split(",")[0].trim();
}

async function passesRecaptcha(token: string) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) {
    // Local dev runs without keys. A live site without the secret refuses
    // every message instead of letting bots through.
    if (process.env.NODE_ENV !== "production") return true;
    console.error("Contact form: RECAPTCHA_SECRET_KEY is not set.");
    return false;
  }
  if (!token) return false;

  const body = new URLSearchParams({ secret, response: token });
  const ip = await clientIp();
  if (ip) body.set("remoteip", ip);

  try {
    const response = await fetch(verifyUrl, { method: "POST", body });
    if (!response.ok) return false;
    const result = (await response.json()) as {
      success?: boolean;
      action?: string;
      score?: number;
    };
    // Logged so the cutoff can be tuned against real visitors.
    console.info(`Contact form: reCAPTCHA score ${result.score ?? "none"}.`);
    return (
      result.success === true &&
      result.action === recaptchaAction &&
      (result.score ?? 0) >= recaptchaMinScore
    );
  } catch (error) {
    console.error("Contact form: reCAPTCHA verification failed.", error);
    return false;
  }
}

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

  if (!(await passesRecaptcha(text("g-recaptcha-response")))) {
    return { status: "failed", reason: "unverified" };
  }

  if (!(await deliver(fields))) return { status: "failed", reason: "unsent" };

  return { status: "sent" };
}
