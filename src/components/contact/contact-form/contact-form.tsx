"use client";

import Script from "next/script";
import {
  type ChangeEvent,
  type FormEvent,
  startTransition,
  useActionState,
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
import { getRecaptchaToken, recaptchaScript, recaptchaSiteKey } from "./recaptcha";
import { site } from "@/lib/site";
import styles from "./contact-form.module.scss";

const empty: Fields = { name: "", email: "", topic: "", message: "" };
const idle: SendState = { status: "idle" };
const allTouched = Object.fromEntries(fieldNames.map((name) => [name, true])) as Record<
  FieldName,
  boolean
>;

export function ContactForm() {
  const [values, setValues] = useState(empty);
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [verifying, setVerifying] = useState(false);
  const [captchaFailed, setCaptchaFailed] = useState(false);
  const [state, formAction, sending] = useActionState(sendMessage, idle);

  const form = useRef<HTMLFormElement>(null);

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
        event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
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
      data.set("g-recaptcha-response", await getRecaptchaToken());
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
      noValidate
    >
      {recaptchaSiteKey ? <Script src={recaptchaScript} /> : null}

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

      <div className={styles.field}>
        <label className={styles.label} htmlFor="contact-topic">
          Topic
        </label>
        <div className={styles.select}>
          <select {...field("topic")} className={styles.control} required>
            <option value="" disabled>
              Choose one
            </option>
            {topics.map((topic) => (
              <option key={topic.value} value={topic.value}>
                {topic.label}
              </option>
            ))}
          </select>
        </div>
        {errorText("topic")}
      </div>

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
            We couldn&apos;t verify this message. Email us at{" "}
            <a href={`mailto:${site.email}`}>{site.email}</a> instead.
          </p>
        ) : null}
      </div>

      <p className={styles.legal}>
        This site is protected by reCAPTCHA and the Google{" "}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
          Privacy Policy
        </a>{" "}
        and{" "}
        <a href="https://policies.google.com/terms" target="_blank" rel="noreferrer">
          Terms of Service
        </a>{" "}
        apply.
      </p>
    </form>
  );
}
