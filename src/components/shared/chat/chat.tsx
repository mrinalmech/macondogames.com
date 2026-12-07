"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import janice from "./panel/janice.webp";
import styles from "./chat.module.scss";

// The button that opens Janice's comms panel, on every page. The panel and
// its pictures load the first time it opens, so a page that never opens it
// pays only for the button.

const loadPanel = () => import("./panel/panel").then((module) => module.Panel);
const Panel = dynamic(loadPanel, { ssr: false });

export function Chat() {
  const [open, setOpen] = useState(false);
  // Stays true after the first open, so the conversation survives a close.
  const [mounted, setMounted] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);

  // Set when the panel closes from the keyboard or its close button, so
  // focus lands back on the button once it shows again.
  const restore = useRef(false);

  const close = useCallback(() => setOpen(false), []);
  const returnFocus = useCallback(() => {
    restore.current = true;
  }, []);

  // While the panel is open, everything else on the page is inert and the
  // page behind it does not scroll.
  useLayoutEffect(() => {
    if (!open) return;
    const blocked = [...document.body.children].filter(
      (node): node is HTMLElement => node instanceof HTMLElement && !node.contains(root.current),
    );
    for (const node of blocked) node.inert = true;
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;

    return () => {
      for (const node of blocked) node.inert = false;
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
    };
  }, [open]);

  useLayoutEffect(() => {
    if (open || !restore.current) return;
    restore.current = false;
    button.current?.focus();
  }, [open]);

  return (
    <div ref={root} className={styles.chat}>
      <button
        ref={button}
        type="button"
        className={styles.launcher}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={mounted ? "chat-panel" : undefined}
        hidden={open}
        onClick={() => {
          setMounted(true);
          setOpen(true);
        }}
        // Starts fetching the panel's code before the click lands.
        onPointerEnter={() => void loadPanel()}
        onFocus={() => void loadPanel()}
      >
        <span className={styles.face} aria-hidden="true">
          {/* The sheet is eleven faces across, so it paints 11 × 2.6rem wide. */}
          <Image src={janice} alt="" sizes="29rem" fetchPriority="low" className={styles.sprite} />
        </span>
        <span className={styles.label}>Talk to Janice</span>
      </button>
      {mounted ? <Panel open={open} onClose={close} returnFocus={returnFocus} /> : null}
    </div>
  );
}
