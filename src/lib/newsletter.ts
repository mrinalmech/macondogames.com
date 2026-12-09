import "server-only";
import { site } from "./site";

// Studio news goes out through Kit. The site only signs people up: Kit
// stores the list, sends the confirmation email (the form is double opt-in),
// and handles unsubscribes. Issues are written and sent in Kit.

const kitApi = "https://api.kit.com/v4";

// Where a sign-up came from. Kit keeps it as the subscriber's referrer.
export const signupSources = {
  home: `${site.url}/`,
  contact: `${site.url}/contact`,
} as const;

export type SignupSource = keyof typeof signupSources;

async function kit(path: string, key: string, body: object) {
  const response = await fetch(`${kitApi}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Kit-Api-Key": key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    // Kit's error names the cause (a bad key, an archived form) without the
    // address, so it is safe to log.
    throw new Error(`Kit ${path} answered ${response.status}: ${await response.text()}`);
  }
}

// Returns false when Kit did not take the address.
export async function subscribe(email: string, source: SignupSource) {
  const key = process.env.KIT_API_KEY;
  const formId = process.env.KIT_FORM_ID;
  if (!key || !formId) {
    // Local dev runs without Kit and only notes the sign-up. A live site
    // without it says so, and the visitor is told it did not work.
    if (process.env.NODE_ENV !== "production") {
      console.info("Newsletter: KIT_API_KEY or KIT_FORM_ID is not set, so nobody was signed up.");
      return true;
    }
    console.error("Newsletter: KIT_API_KEY or KIT_FORM_ID is not set.");
    return false;
  }

  try {
    // A new address starts inactive. Joining the double opt-in form sends
    // Kit's confirmation email, and confirming makes it active. An existing
    // subscriber keeps their state: Kit does not change it here.
    await kit("/subscribers", key, { email_address: email, state: "inactive" });
    await kit(`/forms/${encodeURIComponent(formId)}/subscribers`, key, {
      email_address: email,
      referrer: signupSources[source],
    });
    return true;
  } catch (error) {
    console.error("Newsletter: Kit did not take the sign-up.", error);
    return false;
  }
}
