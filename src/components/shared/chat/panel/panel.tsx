"use client";

import Image from "next/image";
import Link from "next/link";
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { type ChatEnd, decodeEvents } from "@/lib/chat/events";
import { greeting, starters } from "@/lib/chat/janice";
import { type ChatTurn, messageMax } from "@/lib/chat/request";
import { getRecaptchaToken, recaptchaActions, warmRecaptcha } from "@/lib/guard/recaptcha";
import { fadeInDelayMs, fadeMs } from "@/components/shared/chat/motion";
import { useReducedMotion } from "@/lib/reduced-motion";
import { replyParts } from "./reply-links";
import { useTyping } from "./typing";
import screenB from "./screen-b.webp";
import screenBfl from "./screen-bfl.webp";
import screenBfr from "./screen-bfr.webp";
import screenBl from "./screen-bl.webp";
import screenBr from "./screen-br.webp";
import screenL from "./screen-l.webp";
import screenR from "./screen-r.webp";
import screenT from "./screen-t.webp";
import screenTl from "./screen-tl.webp";
import screenTr from "./screen-tr.webp";
import styles from "./panel.module.scss";

// The comms panel: the text monitor Janice's replies scroll in. Her portrait
// monitor (chat.tsx) docks in the room left at its top. The text monitor is
// one frame (lib/first-paint/frame-reveal.ts), so it shows whole once every piece has
// loaded.

type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  // How Janice's reply ended. A note is the panel's own message, such as a
  // failed send, and is never sent back to the model.
  state?: "streaming" | ChatEnd | "note";
};

// The text monitor's pieces, as panel.module.scss places them.
const pieces = [
  { src: screenTl, className: styles.tl, sizes: "43px" },
  { src: screenT, className: styles.t, sizes: "28rem" },
  { src: screenTr, className: styles.tr, sizes: "40px" },
  { src: screenL, className: styles.l, sizes: "43px" },
  { src: screenR, className: styles.r, sizes: "40px" },
  { src: screenBl, className: styles.bl, sizes: "43px" },
  { src: screenBfl, className: styles.bfl, sizes: "28rem" },
  { src: screenB, className: styles.b, sizes: "28rem" },
  { src: screenBfr, className: styles.bfr, sizes: "28rem" },
  { src: screenBr, className: styles.br, sizes: "40px" },
];

const notes = {
  busy: "That's a lot of messages in a short time. Give it a few minutes and try again.",
  blocked: "Your message didn't go through. Reload the page and try again.",
  failed: "I can't answer right now. Try again in a moment, or reach the studio at /contact.",
  refused: "That's not something I can help with here. For anything else, the studio is at /contact.",
};

// The conversation as the model sees it: whole exchanges only. A question
// whose reply failed is left out, with its failure.
function history(messages: Message[]): ChatTurn[] {
  const turns: ChatTurn[] = [];
  for (const [index, message] of messages.entries()) {
    if (message.role !== "user") continue;
    const reply = messages[index + 1];
    if (reply?.role !== "assistant" || !reply.text) continue;
    if (reply.state !== "done" && reply.state !== "cut") continue;
    turns.push({ role: "user", text: message.text }, { role: "assistant", text: reply.text });
  }
  return turns;
}

function Reply({ text, onLeave }: { text: string; onLeave: () => void }) {
  return replyParts(text).map((part, index) => {
    if (part.kind === "text") return part.text;
    if (part.kind === "page") {
      return (
        <Link key={index} href={part.href} className={styles.link} onClick={onLeave}>
          {part.text}
        </Link>
      );
    }
    return (
      <a key={index} href={part.href} className={styles.link} target="_blank" rel="noreferrer">
        {part.text}
      </a>
    );
  });
}

const fadeIn = [{ opacity: 0 }, { opacity: 1 }];
const fadeOut = [{ opacity: 1 }, { opacity: 0 }];

export function Panel({
  open,
  onClose,
  returnFocus,
  onTalking,
}: {
  open: boolean;
  onClose: () => void;
  // The control that opened the panel. Focus goes back to it on close.
  returnFocus: () => void;
  // Whether Janice's words are arriving, so her mouth moves.
  onTalking: (talking: boolean) => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const nextId = useRef(1);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const pinned = useRef(true);
  const request = useRef<AbortController | null>(null);

  const last = messages.at(-1);
  const reduced = useReducedMotion();
  // Her latest reply is typed out on screen. A note shows whole.
  const typed = last?.role === "assistant" && last.state !== "note" ? last : undefined;
  const typing = useTyping(typed?.id ?? 0, typed?.text ?? "", reduced);
  // She is still replying until the last of it is on screen.
  const replying = last?.state === "streaming" || typing.typing;
  const talking = typing.talking;
  const scrim = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Closing, the panel stays drawn while it fades out.
  const [closing, setClosing] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setClosing(!open && !reduced);
  }
  const shown = open || closing;

  useEffect(() => onTalking(talking), [talking, onTalking]);

  // Opening, the scrim fades in with the portrait's move, and the text
  // monitor follows once the portrait is most of the way up.
  useLayoutEffect(() => {
    if (!open || reduced) return;
    const fades = [
      scrim.current?.animate(fadeIn, { duration: fadeMs }),
      panel.current?.animate(fadeIn, { duration: fadeMs, delay: fadeInDelayMs, fill: "backwards" }),
    ];
    return () => {
      for (const fade of fades) fade?.cancel();
    };
  }, [open, reduced]);

  useEffect(() => {
    if (!closing) return;
    const fades = [scrim.current, panel.current].map((node) =>
      node?.animate(fadeOut, { duration: fadeMs, fill: "forwards" }),
    );
    let live = true;
    void Promise.all(fades.map((fade) => fade?.finished)).then(
      () => live && setClosing(false),
      () => {},
    );
    return () => {
      live = false;
      for (const fade of fades) fade?.cancel();
    };
  }, [closing]);

  function close() {
    onClose();
    returnFocus();
  }

  // Focus goes to the message field whenever the panel opens.
  useLayoutEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  // Escape closes the panel, from anywhere in it.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onClose();
      returnFocus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, returnFocus]);

  // Follow the reply as it grows, unless the visitor has scrolled up to read.
  useLayoutEffect(() => {
    const list = log.current;
    if (list && pinned.current) list.scrollTop = list.scrollHeight;
  }, [messages, open, typing.shown]);

  // A reply still streaming when the panel goes away is dropped.
  useEffect(() => () => request.current?.abort(), []);

  function update(id: number, change: (message: Message) => Message) {
    setMessages((current) =>
      current.map((message) => (message.id === id ? change(message) : message)),
    );
  }

  async function send(text: string) {
    const question: Message = { id: nextId.current++, role: "user", text };
    const reply: Message = { id: nextId.current++, role: "assistant", text: "", state: "streaming" };
    const turns = [...history(messages), { role: "user" as const, text }];

    pinned.current = true;
    setMessages((current) => [...current, question, reply]);
    setAnnouncement("Janice is replying.");

    const fail = (note: string) => {
      update(reply.id, (message) => ({ ...message, text: note, state: "note" }));
      setAnnouncement(note);
    };

    let token: string;
    try {
      token = await getRecaptchaToken(recaptchaActions.chat);
    } catch {
      fail(notes.blocked);
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    let response: Response;
    try {
      response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: turns, token }),
        signal: controller.signal,
      });
    } catch {
      if (!controller.signal.aborted) fail(notes.failed);
      return;
    }

    if (!response.ok || !response.body) {
      if (response.status === 429) fail(notes.busy);
      else if (response.status === 403) fail(notes.blocked);
      else fail(notes.failed);
      return;
    }

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    let written = "";
    let end: ChatEnd = "failed";
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const { events, rest } = decodeEvents(buffer + value);
        buffer = rest;
        for (const event of events) {
          if (event.type === "text") {
            written += event.text;
            update(reply.id, (message) => ({ ...message, text: written }));
          } else {
            end = event.reason;
          }
        }
      }
    } catch {
      if (controller.signal.aborted) return;
    }

    if (end === "refused") return fail(notes.refused);
    if (end === "failed" || !written.trim()) return fail(notes.failed);

    const final = end === "cut" ? `${written.trimEnd()}…` : written;
    update(reply.id, (message) => ({ ...message, text: final, state: end }));
    setAnnouncement(`Janice: ${final}`);
  }

  // A starter question is sent as if typed. The buttons go with it, so focus
  // moves to the message field.
  function ask(text: string) {
    input.current?.focus();
    void send(text);
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || replying) return;
    setDraft("");
    void send(text);
  }

  // Enter sends. Shift+Enter starts a new line.
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <>
      <div
        ref={scrim}
        className={styles.scrim}
        hidden={!shown}
        onClick={close}
        aria-hidden="true"
      />
      <div ref={panel} id="chat-panel" className={styles.panel} hidden={!shown}>
        <div className={styles.frame} data-frame="" suppressHydrationWarning>
          {/* Room for the portrait monitor, which docks here. */}
          <div className={styles.dock} />

          <div className={styles.console}>
            <div className={styles.screen} />
            {pieces.map((piece) => (
              <Image
                key={piece.className}
                src={piece.src}
                alt=""
                sizes={piece.sizes}
                // Line art, like the portrait.
                quality={90}
                data-part=""
                className={`${styles.piece} ${piece.className}`}
              />
            ))}
            <div className={styles.content}>
              <ol
                ref={log}
                className={styles.log}
                aria-label="Conversation"
                tabIndex={0}
                onScroll={(event) => {
                  const list = event.currentTarget;
                  pinned.current = list.scrollHeight - list.scrollTop - list.clientHeight < 24;
                }}
              >
                <li className={styles.janice}>
                  <span className="sr-only">Janice: </span>
                  {greeting}
                </li>
                {messages.length === 0 ? (
                  <li className={styles.starters}>
                    <ul aria-label="Suggested questions" onFocus={warmRecaptcha}>
                      {starters.map((starter) => (
                        <li key={starter}>
                          <button
                            type="button"
                            className={styles.starter}
                            onClick={() => ask(starter)}
                          >
                            {starter}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                ) : null}
                {messages.map((message) => {
                  const text = message === typed ? typing.shown : message.text;
                  return (
                    <li
                      key={message.id}
                      className={message.role === "user" ? styles.visitor : styles.janice}
                      data-state={message.state}
                    >
                      <span className="sr-only">
                        {message.role === "user" ? "You: " : "Janice: "}
                      </span>
                      {message.role === "user" ? (
                        message.text
                      ) : text ? (
                        <Reply text={text} onLeave={onClose} />
                      ) : (
                        <span className={styles.waiting} aria-hidden="true" />
                      )}
                    </li>
                  );
                })}
              </ol>

              <form className={styles.form} onSubmit={submit} onFocus={warmRecaptcha}>
                <label htmlFor="chat-message" className="sr-only">
                  Message Janice
                </label>
                <textarea
                  ref={input}
                  id="chat-message"
                  className={styles.field}
                  rows={2}
                  maxLength={messageMax}
                  placeholder="Ask about Global Steel…"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={onKeyDown}
                  aria-describedby="chat-terms"
                />
                <button type="submit" className={styles.send} disabled={replying || !draft.trim()}>
                  Send
                </button>
              </form>
              <p id="chat-terms" className={styles.terms}>
                Janice is an AI and can get things wrong. Don&apos;t share personal details. See
                the{" "}
                <Link href="/privacy" className={styles.link} onClick={onClose}>
                  privacy policy
                </Link>
                . This site is protected by reCAPTCHA and the{" "}
                <a
                  href="https://policies.google.com/privacy"
                  className={styles.link}
                  target="_blank"
                  rel="noreferrer"
                >
                  Google Privacy Policy
                </a>{" "}
                and{" "}
                <a
                  href="https://policies.google.com/terms"
                  className={styles.link}
                  target="_blank"
                  rel="noreferrer"
                >
                  Google Terms of Service
                </a>{" "}
                apply.
              </p>
            </div>
          </div>
        </div>
        {/* Read once each reply is whole. The log itself is not live, or a
            screen reader would read every piece as it streams in. */}
        <p className="sr-only" role="status">
          {announcement}
        </p>
      </div>
    </>
  );
}
