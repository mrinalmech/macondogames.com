"use client";

import {
  type ChangeEvent,
  type FormEvent,
  startTransition,
  useActionState,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type FieldName,
  type Fields,
  fieldNames,
  messageMax,
  topics,
  validate,
} from "./fields";
import { type SendState, sendMessage } from "./send-message";
import { trackEvent } from "@/lib/analytics";
import { getRecaptchaToken, recaptchaActions, warmRecaptcha } from "@/lib/guard/recaptcha";
import { site } from "@/lib/site";
import styles from "./contact-form.module.scss";

const empty: Fields = { name: "", email: "", topic: "", message: "" };
const idle: SendState = { status: "idle" };
const allTouched = Object.fromEntries(fieldNames.map((name) => [name, true])) as Record<
  FieldName,
  boolean
>;

// Next keeps a page it leaves mounted but hidden, so a half-written message
// or the sent panel would still be there on return. Hiding runs this cleanup,
// and the new key brings the form back blank on the next visit.
export function ContactForm() {
  const [visit, setVisit] = useState(0);

  useLayoutEffect(() => () => setVisit((current) => current + 1), []);

  return <Form key={visit} />;
}

function Form() {
  const [values, setValues] = useState(empty);
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [verifying, setVerifying] = useState(false);
  const [captchaFailed, setCaptchaFailed] = useState(false);
  const [state, formAction, sending] = useActionState(sendMessage, idle);

  const form = useRef<HTMLFormElement>(null);

  // GA4's recommended name for a lead form. The topic is one of four fixed
  // values, never anything the visitor typed. It does nothing without consent.
  useEffect(() => {
    if (state.status === "sent") trackEvent("generate_lead", { topic: values.topic });
  }, [state.status, values.topic]);

  const errors = validate(values);
  const serverErrors = state.status === "invalid" ? state.errors : {};
  const errorFor = (name: FieldName) =>
    touched[name] ? (errors[name] ?? serverErrors[name]) : undefined;

  function field(name: FieldName) {
    const error = errorFor(name);
    return {
      id: `contact-${name}`,
      name,
      value: values[name],
      onChange: (
        event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => {
        const { value } = event.target;
        setValues((current) => ({ ...current, [name]: value }));
      },
      onBlur: () => setTouched((current) => ({ ...current, [name]: true })),
      "aria-invalid": error ? true : undefined,
      "aria-describedby": error ? `contact-${name}-error` : undefined,
    };
  }

  // Always rendered, so the line is reserved and an error never moves the
  // fields below it.
  function errorText(name: FieldName) {
    return (
      <p id={`contact-${name}-error`} className={styles.error}>
        {errorFor(name)}
      </p>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(allTouched);

    const firstInvalid = fieldNames.find((name) => errors[name]);
    if (firstInvalid) {
      form.current?.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }

    const data = new FormData(event.currentTarget);
    setCaptchaFailed(false);
    setVerifying(true);
    try {
      data.set("g-recaptcha-response", await getRecaptchaToken(recaptchaActions.contact));
      startTransition(() => formAction(data));
    } catch {
      setCaptchaFailed(true);
    } finally {
      setVerifying(false);
    }
  }

  if (state.status === "sent") {
    return (
      // The panel is shorter than the form, so focusing it brings it into
      // view and has screen readers read it.
      <div
        ref={(panel) => panel?.focus()}
        className={styles.sent}
        tabIndex={-1}
        aria-labelledby="contact-sent-heading"
      >
        <h2 id="contact-sent-heading" className={styles.sentHeading}>Transmission received</h2>
        <p>
          Thanks, {values.name.trim()}. We read every message and will reply to{" "}
          {values.email.trim()}.
        </p>
        {state.newsletter === "pending" ? (
          <p>To get studio news, open the email from us and confirm your subscription.</p>
        ) : null}
        {state.newsletter === "failed" ? (
          <p>
            We couldn&apos;t sign you up for studio news just now. Try again from the home
            page.
          </p>
        ) : null}
      </div>
    );
  }

  const busy = verifying || sending;
  const messageLength = values.message.trim().length;

  return (
    <form
      ref={form}
      className={styles.form}
      action={formAction}
      onSubmit={handleSubmit}
      // Fetches reCAPTCHA while the visitor writes. A failure here is retried on send.
      onFocus={warmRecaptcha}
      noValidate
    >

      <p className={styles.intro}>
        Press, publishing, bugs or just saying hi. Send it here and it lands with the
        studio.
      </p>

      <div className={styles.pair}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="contact-name">
            Name
          </label>
          <input
            {...field("name")}
            className={styles.control}
            type="text"
            autoComplete="name"
            required
          />
          {errorText("name")}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="contact-email">
            Email
          </label>
          <input
            {...field("email")}
            className={styles.control}
            type="email"
            autoComplete="email"
            inputMode="email"
            spellCheck={false}
            required
          />
          {errorText("email")}
        </div>
      </div>

      {/* Four topics fit on screen, so they are radio buttons, not a
          dropdown the browser draws in its own face. The group counts as
          touched once focus leaves it. */}
      <fieldset
        className={styles.field}
        aria-describedby={errorFor("topic") ? "contact-topic-error" : undefined}
        onBlur={(event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          setTouched((current) => ({ ...current, topic: true }));
        }}
      >
        <legend className={styles.label}>Topic</legend>
        <div className={styles.topics} data-invalid={errorFor("topic") ? "" : undefined}>
          {topics.map((topic) => (
            <label key={topic.value} className={styles.topic}>
              <input
                type="radio"
                name="topic"
                value={topic.value}
                checked={values.topic === topic.value}
                onChange={() => setValues((current) => ({ ...current, topic: topic.value }))}
                required
              />
              <span>{topic.label}</span>
            </label>
          ))}
        </div>
        {errorText("topic")}
      </fieldset>

      <div className={styles.field}>
        <div className={styles.labelRow}>
          <label className={styles.label} htmlFor="contact-message">
            Message
          </label>
          <span
            className={messageLength > messageMax ? styles.countOver : styles.count}
            aria-hidden="true"
          >
            {messageLength} / {messageMax}
          </span>
        </div>
        <textarea
          {...field("message")}
          className={`${styles.control} ${styles.message}`}
          rows={8}
          required
        />
        {errorText("message")}
      </div>

      {/* Unticked unless the visitor ticks it: news needs their consent. */}
      <label className={styles.optIn}>
        <input type="checkbox" name="newsletter" value="yes" />
        <span>Receive the latest news. You can unsubscribe at any time.</span>
      </label>

      {/* People never see this field. Bots that fill every input do. */}
      <div className={styles.trap} aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className={styles.actions}>
        <button className={styles.submit} type="submit" disabled={sending}>
          {busy ? "Transmitting…" : "Transmit"}
        </button>
        {state.status === "failed" || captchaFailed ? (
          <p className={styles.alert} role="alert">
            We couldn&apos;t{" "}
            {state.status === "failed" && state.reason === "unsent" && !captchaFailed
              ? "send"
              : "verify"}{" "}
            this message. Email us at{" "}
            <a href={`mailto:${site.email}`}>{site.email}</a> instead.
          </p>
        ) : null}
      </div>

      <p className={styles.legal}>
        {/* "Google" sits inside the links so they are not named like the site's own
            privacy policy link in the cookie banner. */}
        This site is protected by reCAPTCHA and the{" "}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
          Google Privacy Policy
        </a>{" "}
        and{" "}
        <a href="https://policies.google.com/terms" target="_blank" rel="noreferrer">
          Google Terms of Service
        </a>{" "}
        apply.
      </p>
    </form>
  );
}
