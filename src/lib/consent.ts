import { useSyncExternalStore } from "react";
import { consentCookie as cookieName, consentPattern as pattern } from "./first-paint/consent-script";

// The visitor's answer to the cookie banner. It lives in a first-party
// cookie, which needs no consent of its own because it only holds the answer.
export type Consent = "granted" | "denied";

// About six months. Then the banner asks again.
const maxAge = 60 * 60 * 24 * 182;

const listeners = new Set<() => void>();
// The footer's Cookie settings link reopens the banner over a saved answer.
let reopened = false;

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readConsent(): Consent | "unset" {
  const match = document.cookie.match(pattern);
  return match ? (match[1] as Consent) : "unset";
}

export function setConsent(consent: Consent) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${cookieName}=${consent}; Max-Age=${maxAge}; Path=/; SameSite=Lax${secure}`;
  reopened = false;
  notify();
}

export function reopenConsent() {
  reopened = true;
  notify();
}

// The server has no answer to read, so it renders undefined, and pages stay
// cacheable. The tag only loads once the browser has read the cookie. Until
// then the banner leans on consentScript.
export function useConsent() {
  return useSyncExternalStore(subscribe, readConsent, () => undefined);
}

export function useConsentReopened() {
  return useSyncExternalStore(
    subscribe,
    () => reopened,
    () => false,
  );
}
