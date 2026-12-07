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
import { greeting } from "@/lib/chat/janice";
import { type ChatTurn, messageMax } from "@/lib/chat/request";
import { getRecaptchaToken, recaptchaActions, warmRecaptcha } from "@/lib/recaptcha";
import janice from "./janice.webp";
import monitor from "./monitor.webp";
import { replyParts } from "./reply-links";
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

// The comms panel: Janice's portrait monitor over the text monitor her
// replies scroll in. The two monitors are one frame (lib/frame-reveal.ts),
// so the panel shows whole once every piece has loaded.

type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  // How Janice's reply ended. A note is the panel's own message, such as a
  // failed send, and is never sent back to the model.
  state?: "streaming" | ChatEnd | "note";
};

// The sprite sheet: the closed mouth, then the talking frames.
const spriteFrames = 11;
// Mouth shapes per second while a reply streams in.
const talkFps = 9;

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
  busy: "Easy, operative. That's a lot of transmissions. Give it a few minutes and try again.",
  blocked: "The line didn't take your message. Reload the page and try again.",
  failed: "Comms are down on my end. Try again in a moment, or reach the studio at /contact.",
  refused: "That's not something I can cover on this channel. For anything else, the studio is at /contact.",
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

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

// Which sprite frame shows: closed while she listens, a random mouth shape
// while her words arrive. Under reduced motion her mouth stays closed.
function useMouth(talking: boolean) {
  const reduced = useReducedMotion();
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (!talking || reduced) return;
    const timer = window.setInterval(() => {
      setFrame((current) => {
        let next = current;
        while (next === current) next = 1 + Math.floor(Math.random() * (spriteFrames - 1));
        return next;
      });
    }, 1000 / talkFps);
    return () => {
      window.clearInterval(timer);
      setFrame(0);
    };
  }, [talking, reduced]);

  return talking && !reduced ? frame : 0;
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

export function Panel({
  open,
  onClose,
  returnFocus,
}: {
  open: boolean;
  onClose: () => void;
  // The control that opened the panel. Focus goes back to it on close.
  returnFocus: () => void;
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
  const replying = last?.state === "streaming";
  const mouth = useMouth(replying && Boolean(last?.text));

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
  }, [messages, open]);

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
      <div className={styles.scrim} hidden={!open} onClick={close} aria-hidden="true" />
      <div
        id="chat-panel"
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-heading"
        hidden={!open}
      >
        <div className={styles.frame} data-frame="" suppressHydrationWarning>
          <div className={styles.portrait}>
            <Image src={monitor} alt="" sizes="15rem" data-part="" className={styles.monitor} />
            <div className={styles.view}>
              <div className={styles.face}>
                <Image
                  src={janice}
                  alt=""
                  sizes="86rem"
                  data-part=""
                  className={styles.sprite}
                  style={{ transform: `translateX(${(-100 * mouth) / spriteFrames}%)` }}
                />
              </div>
            </div>
            {/* The dialog's name. The name plate in the drawing stays blank. */}
            <h2 id="chat-heading" className="sr-only">
              Janice Summers
            </h2>
          </div>
          <div className={styles.console}>
            <div className={styles.screen} />
            {pieces.map((piece) => (
              <Image
                key={piece.className}
                src={piece.src}
                alt=""
                sizes={piece.sizes}
                data-part=""
                className={`${styles.piece} ${piece.className}`}
              />
            ))}
            <div className={styles.content}>
              <button type="button" className={styles.close} onClick={close}>
                <span className="sr-only">Close chat</span>
                <span aria-hidden="true">×</span>
              </button>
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
                <li className={`${styles.janice} ${styles.greeting}`}>
                  <span className="sr-only">Janice: </span>
                  {greeting}
                </li>
                {messages.map((message) => (
                  <li
                    key={message.id}
                    className={message.role === "user" ? styles.visitor : styles.janice}
                    data-state={message.state}
                  >
                    <span className="sr-only">{message.role === "user" ? "You: " : "Janice: "}</span>
                    {message.role === "user" ? (
                      message.text
                    ) : message.text ? (
                      <Reply text={message.text} onLeave={onClose} />
                    ) : (
                      <span className={styles.waiting} aria-hidden="true" />
                    )}
                  </li>
                ))}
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
                . Protected by reCAPTCHA:{" "}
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
