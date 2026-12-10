"use client";

import Link from "next/link";
import { type FormEvent, useActionState, useEffect, useRef, useState } from "react";
import { BotTrap } from "@/components/shared/bot-trap/bot-trap";
import { RecaptchaNotice } from "@/components/shared/recaptcha-notice/recaptcha-notice";
import { trackEvent } from "@/lib/analytics";
import { useGuardedSubmit } from "@/lib/form/use-guarded-submit";
import { useVisitKey } from "@/lib/form/use-visit-key";
import { recaptchaActions, warmRecaptcha } from "@/lib/guard/recaptcha";
import { emailError } from "./email-error";
import { type JoinState, joinNewsletter } from "./join-newsletter";
import styles from "./newsletter.module.scss";

const idle: JoinState = { status: "idle" };

// The sign-up is blank again on every visit to the page (use-visit-key.ts).
export function Newsletter() {
  const visit = useVisitKey();

  return (
    <section className={styles.newsletter} aria-labelledby="newsletter-heading">
      <div className={styles.panel}>
        <h2 id="newsletter-heading" className={styles.heading}>
          Mission briefings
        </h2>
        <SignUp key={visit} />
      </div>
    </section>
  );
}

function SignUp() {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [state, formAction, sending] = useActionState(joinNewsletter, idle);
  const { send, busy, captchaFailed } = useGuardedSubmit(
    recaptchaActions.newsletter,
    formAction,
    sending,
  );

  const input = useRef<HTMLInputElement>(null);

  // GA4's recommended name for a sign-up. Kit has only sent the confirmation
  // email, so this counts requests, not confirmed subscribers. It does
  // nothing without consent.
  useEffect(() => {
    if (state.status === "joined") trackEvent("sign_up", { method: "home" });
  }, [state.status]);

  const error = touched
    ? (emailError(email) ?? (state.status === "invalid" ? state.error : undefined))
    : undefined;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);

    if (emailError(email)) {
      input.current?.focus();
      return;
    }

    await send(event);
  }

  if (state.status === "joined") {
    return (
      // Focus moves here so screen readers read the next step.
      <p ref={(note) => note?.focus()} className={styles.joined} tabIndex={-1}>
        Almost there. Open the email we just sent to {email.trim()} and confirm your
        subscription.
      </p>
    );
  }

  return (
    <>
      <p className={styles.intro}>
        Devlogs, playtests, and launch news for Global Steel, a few times a year.
      </p>
      <form
        className={styles.form}
        action={formAction}
        onSubmit={handleSubmit}
        onFocus={warmRecaptcha}
        noValidate
      >
        <label className={styles.label} htmlFor="newsletter-email">
          Email
        </label>
        <div className={styles.row}>
          <input
            ref={input}
            id="newsletter-email"
            name="email"
            className={styles.control}
            type="email"
            autoComplete="email"
            inputMode="email"
            spellCheck={false}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => setTouched(email.trim() !== "")}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "newsletter-email-error" : undefined}
          />
          <button className={styles.submit} type="submit" disabled={sending}>
            {busy ? "Subscribing…" : "Subscribe"}
          </button>
        </div>
        <p id="newsletter-email-error" className={styles.error}>
          {error}
        </p>

        <BotTrap />

        {state.status === "failed" || captchaFailed ? (
          <p className={styles.alert} role="alert">
            We couldn&apos;t sign you up just now. Try again later.
          </p>
        ) : null}
      </form>
      <p className={styles.legal}>
        You can unsubscribe from any email. See the <Link href="/privacy">privacy policy</Link>.{" "}
        <RecaptchaNotice />
      </p>
    </>
  );
}
