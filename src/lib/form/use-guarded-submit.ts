import { type FormEvent, startTransition, useState } from "react";
import { getRecaptchaToken, type RecaptchaAction } from "@/lib/guard/recaptcha";

// Sends a form to its server action with a reCAPTCHA token. The token is
// fetched first, so the form is busy from the click, and a second click
// while it waits does nothing. A token that cannot be had fails the send.
export function useGuardedSubmit(
  action: RecaptchaAction,
  formAction: (data: FormData) => void,
  sending: boolean,
) {
  const [verifying, setVerifying] = useState(false);
  const [captchaFailed, setCaptchaFailed] = useState(false);
  const busy = verifying || sending;

  async function send(event: FormEvent<HTMLFormElement>) {
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setCaptchaFailed(false);
    setVerifying(true);
    try {
      data.set("g-recaptcha-response", await getRecaptchaToken(action));
      startTransition(() => formAction(data));
    } catch {
      setCaptchaFailed(true);
    } finally {
      setVerifying(false);
    }
  }

  return { send, busy, captchaFailed };
}
