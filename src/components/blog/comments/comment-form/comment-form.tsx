"use client";

import {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { BotTrap } from "@/components/shared/bot-trap/bot-trap";
import { RecaptchaNotice } from "@/components/shared/recaptcha-notice/recaptcha-notice";
import {
  type PostedComment,
  readAuthor,
  saveAuthor,
  useHydrated,
} from "@/components/blog/comments/posted";
import { useGuardedSubmit } from "@/lib/form/use-guarded-submit";
import { recaptchaActions, warmRecaptcha } from "@/lib/guard/recaptcha";
import { site } from "@/lib/site";
import { commentMax, type FieldName, type Fields, fieldNames, validate } from "./fields";
import { type PostState, postComment } from "./post-comment";
import styles from "./comment-form.module.scss";

const hints: Partial<Record<FieldName, string>> = {
  email: "Never shown.",
  url: "Optional.",
};

const empty: Fields = { name: "", email: "", url: "", comment: "" };
const idle: PostState = { status: "idle" };
const allTouched = Object.fromEntries(fieldNames.map((name) => [name, true])) as Record<
  FieldName,
  boolean
>;

type FormProps = {
  postId: string;
  parentId?: string | null;
  heading: string;
  onPosted: (comment: PostedComment) => void;
  onCancel?: () => void;
  // A reply form opens on a click, and takes focus.
  focusOnMount?: boolean;
};

// A new comment on the post, or a reply in a thread. The thread remounts it
// after each post, so it comes back blank but for the remembered author,
// which fills it once it mounts in the browser.
export function CommentForm(props: FormProps) {
  const hydrated = useHydrated();
  return <Form key={hydrated ? "browser" : "server"} {...props} hydrated={hydrated} />;
}

function Form({
  postId,
  parentId = null,
  heading,
  onPosted,
  onCancel,
  focusOnMount = false,
  hydrated,
}: FormProps & { hydrated: boolean }) {
  const id = useId();
  const [author] = useState(() => (hydrated ? readAuthor() : null));
  const [values, setValues] = useState<Fields>(() => ({ ...empty, ...author }));
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [remember, setRemember] = useState(author !== null);
  const [state, formAction, sending] = useActionState(postComment, idle);
  const { send, busy, captchaFailed } = useGuardedSubmit(
    recaptchaActions.comment,
    formAction,
    sending,
  );
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (focusOnMount) form.current?.querySelector<HTMLElement>('[name="comment"]')?.focus();
  }, [focusOnMount]);

  useEffect(() => {
    if (state.status === "posted") onPosted(state.comment);
  }, [state, onPosted]);

  const errors = validate(values);
  const serverErrors = state.status === "invalid" ? state.errors : {};
  const errorFor = (name: FieldName) =>
    touched[name] ? (errors[name] ?? serverErrors[name]) : undefined;
  const fieldId = (name: FieldName) => `${id}-${name}`;

  function field(name: FieldName) {
    const error = errorFor(name);
    return {
      id: fieldId(name),
      name,
      value: values[name],
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { value } = event.target;
        setValues((current) => ({ ...current, [name]: value }));
      },
      onBlur: () => setTouched((current) => ({ ...current, [name]: true })),
      "aria-invalid": error ? true : undefined,
      "aria-describedby": [error ? `${fieldId(name)}-error` : null, hints[name] ? `${fieldId(name)}-hint` : null]
        .filter(Boolean)
        .join(" ") || undefined,
    };
  }

  function errorText(name: FieldName) {
    return (
      <p id={`${fieldId(name)}-error`} className={styles.error}>
        {errorFor(name)}
      </p>
    );
  }

  function label(name: FieldName, text: string) {
    return (
      <div className={styles.labelRow}>
        <label className={styles.label} htmlFor={fieldId(name)}>
          {text}
        </label>
        {hints[name] ? (
          <span id={`${fieldId(name)}-hint`} className={styles.hint}>
            {hints[name]}
          </span>
        ) : null}
      </div>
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

    saveAuthor(
      remember ? { name: values.name.trim(), email: values.email.trim(), url: values.url.trim() } : null,
    );
    await send(event);
  }

  const commentLength = values.comment.trim().length;
  const problem = captchaFailed ? "failed" : state.status;

  return (
    <form
      ref={form}
      className={styles.form}
      action={formAction}
      onSubmit={handleSubmit}
      onFocus={warmRecaptcha}
      aria-labelledby={`${id}-heading`}
      noValidate
    >
      <h3 id={`${id}-heading`} className={styles.heading}>
        {heading}
      </h3>

      <input type="hidden" name="postId" value={postId} />
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}

      <div className={styles.field}>
        <div className={styles.labelRow}>
          <label className={styles.label} htmlFor={fieldId("comment")}>
            Comment
          </label>
          <span
            className={commentLength > commentMax ? styles.countOver : styles.count}
            aria-hidden="true"
          >
            {commentLength} / {commentMax}
          </span>
        </div>
        <textarea {...field("comment")} className={`${styles.control} ${styles.comment}`} rows={5} required />
        {errorText("comment")}
      </div>

      <div className={styles.trio}>
        <div className={styles.field}>
          {label("name", "Name")}
          <input {...field("name")} className={styles.control} type="text" autoComplete="name" required />
          {errorText("name")}
        </div>

        <div className={styles.field}>
          {label("email", "Email")}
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

        <div className={styles.field}>
          {label("url", "Website")}
          <input
            {...field("url")}
            className={styles.control}
            type="url"
            autoComplete="url"
            inputMode="url"
            spellCheck={false}
          />
          {errorText("url")}
        </div>
      </div>

      <label className={styles.check}>
        <input type="checkbox" name="notify" value="yes" />
        <span>Email me when someone replies.</span>
      </label>

      <label className={styles.check}>
        <input
          type="checkbox"
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
        />
        <span>Remember my name, email, and website on this device.</span>
      </label>

      <BotTrap />

      <div className={styles.actions}>
        <button className={styles.submit} type="submit" disabled={sending}>
          {busy ? "Posting…" : parentId ? "Post reply" : "Post comment"}
        </button>
        {onCancel ? (
          <button className={styles.cancel} type="button" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
        <Problem status={problem} />
      </div>

      <p className={styles.legal}>
        Every comment is read by the studio before it shows. <RecaptchaNotice />
      </p>
    </form>
  );
}

function Problem({ status }: { status: PostState["status"] }) {
  const text: Partial<Record<PostState["status"], ReactNode>> = {
    duplicate: "You already posted that comment.",
    closed: "This post is no longer taking comments here.",
    limited: "That's a lot of comments at once. Wait a few minutes and try again.",
    failed: (
      <>
        We couldn&apos;t post your comment. Try again later, or email it to us at{" "}
        <a href={`mailto:${site.email}`}>{site.email}</a>.
      </>
    ),
  };
  const message = text[status];
  return message ? (
    <p className={styles.alert} role="alert">
      {message}
    </p>
  ) : null;
}
