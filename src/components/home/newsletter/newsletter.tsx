"use client";

import Link from "next/link";
import {
  type FormEvent,
  startTransition,
  useActionState,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { getRecaptchaToken, recaptchaActions, warmRecaptcha } from "@/lib/guard/recaptcha";
import { emailError } from "./email-error";
import { type JoinState, joinNewsletter } from "./join-newsletter";
import styles from "./newsletter.module.scss";

const idle: JoinState = { status: "idle" };

// Next keeps a page it leaves mounted but hidden. Hiding runs this cleanup,
// and the new key brings the sign-up back blank on the next visit.
export function Newsletter() {
  const [visit, setVisit] = useState(0);

  useLayoutEffect(() => () => setVisit((current) => current + 1), []);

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
  const [verifying, setVerifying] = useState(false);
  const [captchaFailed, setCaptchaFailed] = useState(false);
  const [state, formAction, sending] = useActionState(joinNewsletter, idle);

  const input = useRef<HTMLInputElement>(null);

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

    const data = new FormData(event.currentTarget);
    setCaptchaFailed(false);
    setVerifying(true);
    try {
      data.set("g-recaptcha-response", await getRecaptchaToken(recaptchaActions.newsletter));
      startTransition(() => formAction(data));
    } catch {
      setCaptchaFailed(true);
    } finally {
      setVerifying(false);
    }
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

  const busy = verifying || sending;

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
            {busy ? "Sending…" : "Subscribe"}
          </button>
        </div>
        <p id="newsletter-email-error" className={styles.error}>
          {error}
        </p>

        {/* People never see this field. Bots that fill every input do. */}
        <div className={styles.trap} aria-hidden="true">
          <label>
            Website
            <input type="text" name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        {state.status === "failed" || captchaFailed ? (
          <p className={styles.alert} role="alert">
            We couldn&apos;t sign you up just now. Please try again later.
          </p>
        ) : null}
      </form>
      <p className={styles.legal}>
        You can unsubscribe from any email. See the <Link href="/privacy">privacy policy</Link>. This
        site is protected by reCAPTCHA and the{" "}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
          Google Privacy Policy
        </a>{" "}
        and{" "}
        <a href="https://policies.google.com/terms" target="_blank" rel="noreferrer">
          Google Terms of Service
        </a>{" "}
        apply.
      </p>
    </>
  );
}
