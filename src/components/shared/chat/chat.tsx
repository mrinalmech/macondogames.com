"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import janice from "./janice.webp";
import monitor from "./portrait-monitor.webp";
import { dockEasing, dockMs, useReducedMotion } from "./motion";
import styles from "./chat.module.scss";

// Janice's portrait monitor, on every page. Closed, it waits in the corner,
// and its name plate opens the chat. Open, it docks at the top of the comms
// panel, over the text monitor her replies scroll in, and the plate closes
// it. The panel's code and pictures load the first time it opens.

const loadPanel = () => import("./panel/panel").then((module) => module.Panel);
const Panel = dynamic(loadPanel, { ssr: false });

// The sprite sheet: the closed mouth, then the talking frames.
const spriteFrames = 11;
// The talking loop as drawn in art/chat/janice, 01 to 19, by its place on
// the sheet. Most drawings are held for two steps, and 08 and 09 close the
// mouth for a beat. The mouth sits further left in some drawings than in
// others, so the loop plays in this order: picked at random, it jumped from
// side to side.
const talkLoop = [1, 2, 2, 3, 3, 4, 4, 0, 0, 5, 5, 6, 6, 7, 7, 8, 9, 10, 10];
// Steps of the loop a second. The holds make it about nine mouth shapes.
const talkFps = 18;

// Which sprite frame shows: closed while she listens or pauses, the talking
// loop while her words appear. After a pause the loop carries on where it
// stopped, so each sentence does not open on the same shapes. Under reduced
// motion her mouth stays closed.
function useMouth(talking: boolean) {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!talking || reduced) return;
    const timer = window.setInterval(() => {
      setStep((current) => (current + 1) % talkLoop.length);
    }, 1000 / talkFps);
    return () => window.clearInterval(timer);
  }, [talking, reduced]);

  const frame = talkLoop[step];
  return talking && !reduced ? frame : 0;
}

export function Chat() {
  const [open, setOpen] = useState(false);
  // Stays true after the first open, so the conversation survives a close.
  const [mounted, setMounted] = useState(false);
  const [talking, setTalking] = useState(false);
  const mouth = useMouth(talking);
  const reduced = useReducedMotion();

  // A visit that lands on the home page holds the portrait for the hero's
  // opening, as it holds the grid (chat.module.scss). Once the visitor has
  // moved to another page, the portrait is there to stay.
  const pathname = usePathname();
  const [landing] = useState(pathname);
  const [moved, setMoved] = useState(false);
  if (!moved && pathname !== landing) setMoved(true);
  const root = useRef<HTMLDivElement>(null);
  const portrait = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLButtonElement>(null);

  // Where the portrait was drawn when the chat last opened or closed. It
  // moves on from there, even from partway through a move.
  const from = useRef<DOMRect | null>(null);
  // Set when the chat closes from the keyboard or the plate, so focus lands
  // back on the plate.
  const restore = useRef(false);

  const move = useCallback((next: boolean) => {
    from.current = portrait.current?.getBoundingClientRect() ?? null;
    setOpen(next);
  }, []);
  const close = useCallback(() => move(false), [move]);
  const returnFocus = useCallback(() => {
    restore.current = true;
  }, []);

  // While the chat is open, everything else on the page is inert and the
  // page behind it does not scroll.
  useLayoutEffect(() => {
    if (!open) return;
    const chat = root.current;
    const blocked = [...document.body.children].filter(
      (node): node is HTMLElement => node instanceof HTMLElement && !node.contains(chat),
    );
    for (const node of blocked) node.inert = true;
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    // The scrollbar goes, and the page and the chat keep their places.
    if (gap > 0) {
      document.body.style.paddingRight = `${gap}px`;
      chat?.style.setProperty("--scrollbar-gap", `${gap}px`);
    }

    return () => {
      for (const node of blocked) node.inert = false;
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
      chat?.style.removeProperty("--scrollbar-gap");
    };
  }, [open]);

  // The portrait is drawn at its new place, then slides there from where it
  // was: straight up or down, since the corner is under its docked place.
  useLayoutEffect(() => {
    const start = from.current;
    from.current = null;
    const node = portrait.current;
    if (!start || !node || reduced) return;
    for (const animation of node.getAnimations()) animation.cancel();
    const end = node.getBoundingClientRect();
    // Over the panel while it moves, as the panel fades out under it.
    node.dataset.moving = "";
    const animation = node.animate(
      [
        {
          transform: `translate(${start.left - end.left}px, ${start.top - end.top}px)`,
        },
        { transform: "none" },
      ],
      { duration: dockMs, easing: dockEasing },
    );
    const settle = () => delete node.dataset.moving;
    animation.finished.then(settle, () => {});
  }, [open, reduced]);

  useLayoutEffect(() => {
    if (open || !restore.current) return;
    restore.current = false;
    plate.current?.focus();
  }, [open]);

  return (
    <div
      ref={root}
      className={styles.chat}
      // The mobile menu finds it by this, to block it while the menu is open.
      data-chat=""
      data-moved={moved ? "" : undefined}
      data-open={open ? "" : undefined}
      role={open ? "dialog" : undefined}
      aria-modal={open ? true : undefined}
      // Named directly: aria-labelledby on this dialog crashed Firefox under
      // axe's aria-dialog-name check, in chat.spec.ts.
      aria-label={open ? "Janice Summers" : undefined}
    >
      {open ? (
        <h2 className="sr-only">
          Janice Summers
        </h2>
      ) : null}
      <div ref={portrait} className={styles.portrait} data-frame="" suppressHydrationWarning>
        {/* Line art: at the default quality the outlines smear into blocks.
            The portrait is in view on every page, so its pictures load at
            once, behind the page's own: a lazy load could make the frame
            wait long enough to fade in. */}
        <Image
          src={monitor}
          alt=""
          sizes="13rem"
          quality={90}
          loading="eager"
          fetchPriority="low"
          data-part=""
          className={styles.monitor}
        />
        <div className={styles.view}>
          <div className={styles.face}>
            <Image
              src={janice}
              alt=""
              sizes="75rem"
              quality={90}
              loading="eager"
              fetchPriority="low"
              data-part=""
              className={styles.sprite}
              style={{ transform: `translateX(${(-100 * mouth) / spriteFrames}%)` }}
            />
          </div>
        </div>
        <button
          ref={plate}
          type="button"
          className={styles.plate}
          aria-expanded={open}
          onClick={() => {
            if (open) {
              close();
              returnFocus();
            } else {
              setMounted(true);
              move(true);
            }
          }}
          // Starts fetching the panel's code before the click lands.
          onPointerEnter={() => void loadPanel()}
          onFocus={() => void loadPanel()}
        >
          {open ? "Close chat" : "Ask Janice"}
        </button>
      </div>
      {mounted ? (
        <Panel open={open} onClose={close} returnFocus={returnFocus} onTalking={setTalking} />
      ) : null}
    </div>
  );
}
