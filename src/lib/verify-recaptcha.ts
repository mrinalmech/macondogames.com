import { headers } from "next/headers";
import { type RecaptchaAction, recaptchaMinScore } from "./recaptcha";

const verifyUrl = "https://www.google.com/recaptcha/api/siteverify";

async function clientIp() {
  const forwarded = (await headers()).get("x-forwarded-for") ?? "";
  return forwarded.split(",")[0].trim();
}

// True when Google scores the token as a person, for the form named by action.
export async function passesRecaptcha(token: string, action: RecaptchaAction) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) {
    // Local dev runs without keys. A live site without the secret refuses
    // every form instead of letting bots through.
    if (process.env.NODE_ENV !== "production") return true;
    console.error(`reCAPTCHA (${action}): RECAPTCHA_SECRET_KEY is not set.`);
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
    console.info(`reCAPTCHA (${action}): score ${result.score ?? "none"}.`);
    return (
      result.success === true &&
      result.action === action &&
      (result.score ?? 0) >= recaptchaMinScore
    );
  } catch (error) {
    console.error(`reCAPTCHA (${action}): verification failed.`, error);
    return false;
  }
}
