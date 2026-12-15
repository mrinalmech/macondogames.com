"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import janice from "./janice.webp";
import monitor from "./portrait-monitor.webp";
import screen from "./portrait-screen.webp";
import { ChannelChange } from "@/components/shared/channel-change/channel-change";
import { trackEvent } from "@/lib/analytics";
import { lockPage } from "@/lib/overlay";
import { useReducedMotion } from "@/lib/reduced-motion";
import { isTouchScreen } from "@/lib/touch-screen";
import { expectedKeyboard, rememberKeyboard } from "./keyboard";
import { dockEasing, dockMs } from "./motion";
import {
  closedTile,
  closedTiles,
  sheetColumns,
  sheetRows,
  talkLoop,
} from "./talk-sheet";
import styles from "./chat.module.scss";

// Janice's portrait monitor, on every page. Closed, it waits in the corner,
// and the pink TALK button on its name plate opens the chat. Open, it docks
// at the top of the comms panel, over the text monitor her replies scroll in,
// and the same button, now CLOSE, closes it. The panel's code and pictures
// load the first time it opens.

const loadPanel = () => import("./panel/panel").then((module) => module.Panel);
const Panel = dynamic(loadPanel, { ssr: false });

// Frames of the talking loop a second, as it was animated.
const talkFps = 24;

// Which tile of the sheet shows. When her words start to appear, the talking
// loop plays from its first frame, round and round. When they stop, it plays
// on until her lips close, and rests on the closed mouth. The next time she
// talks, it starts again from the first frame. Under reduced motion her
// mouth stays closed.
function useMouth(talking: boolean, reduced: boolean) {
  // The loop's step, or -1 at rest.
  const [step, setStep] = useState(-1);
  const playing = step >= 0;
  const talkingNow = useRef(talking);
  useEffect(() => {
    talkingNow.current = talking;
  });

  useEffect(() => {
    if (reduced || (!talking && !playing)) return;
    const timer = window.setInterval(() => {
      setStep((current) => {
        if (!talkingNow.current && closedTiles.includes(talkLoop[current]))
          return -1;
        const next = current + 1;
        if (next < talkLoop.length) return next;
        return talkingNow.current ? 0 : -1;
      });
    }, 1000 / talkFps);
    return () => window.clearInterval(timer);
  }, [talking, playing, reduced]);

  return playing && !reduced ? talkLoop[step] : closedTile;
}

// How long the panel waits, shrunk for a keyboard, for Safari to report one.
// None comes when a hardware keyboard is in use, and the panel grows back.
// Safari's report lands once the keyboard is up, under half a second, and a
// slow phone gets room to spare.
const keyboardWaitMs = 1500;

// How far a finger can drift on the field and still be tapping it, in CSS
// pixels. Further, and it is a scroll.
const tapSlopPx = 10;

// The portrait is 13rem from 64rem ($chat-portrait-full-from) and 8rem below.
// Her sprite sheet paints at 75/13 of the portrait's width.
const portraitSizes = "(min-width: 64rem) 13rem, 8rem";
const spriteSizes = "(min-width: 64rem) 75rem, 46.2rem";

export function Chat() {
  const [open, setOpen] = useState(false);
  // Stays true after the first open, so the conversation survives a close.
  const [mounted, setMounted] = useState(false);
  const [talking, setTalking] = useState(false);
  const reduced = useReducedMotion();
  const mouth = useMouth(talking, reduced);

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
  // Set when the chat closes from the keyboard or the button, so focus lands
  // back on the button.
  const restore = useRef(false);

  const move = useCallback((next: boolean) => {
    from.current = portrait.current?.getBoundingClientRect() ?? null;
    setOpen(next);
    // Counts how often visitors open her. It does nothing without consent.
    if (next) trackEvent("chat_open");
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
    const { gap, unlock } = lockPage(
      [...document.body.children].filter(
        (node): node is HTMLElement =>
          node instanceof HTMLElement && !node.contains(chat),
      ),
    );
    // The scrollbar goes, and the chat keeps its place with the page.
    if (gap > 0) chat?.style.setProperty("--scrollbar-gap", `${gap}px`);

    // The panel fits the part of the screen the visitor can see. On a phone
    // the keyboard covers the bottom of the page, and iOS pans the view to
    // the field rather than shrink the page, so the panel follows the
    // visual viewport: the portrait stays at the top, the field just above
    // the keyboard, and the conversation between them shrinks. Zoomed in,
    // the panel stays page-sized and the visitor pans around it as usual.
    //
    // Safari reports the keyboard only once it is all the way up, and
    // reports it gone only once it is all the way down. So the panel moves
    // ahead of it on a touch screen: it shrinks to the keyboard it expects
    // (keyboard.ts) the moment a finger touches the field, and grows back
    // the moment the field lets go. Safari slides the whole view to a field
    // the keyboard will cover, and it decides when focus lands, as the
    // finger lifts: by then the quick shrink has the field clear of the
    // keyboard. The panel eases between sizes (panel.module.scss).
    const viewport = window.visualViewport;
    const store = (() => {
      try {
        return window.localStorage;
      } catch {
        return null;
      }
    })();
    const screenNow = () => ({
      width: window.screen.width,
      height: window.screen.height,
      landscape: window.matchMedia("(orientation: landscape)").matches,
    });
    // The keyboard height expected from a touch on the field until Safari
    // reports one. Cleared if none comes.
    let expected: number | null = null;
    let noKeyboard = 0;

    const place = (top: number, height: number) => {
      chat?.style.setProperty("--chat-top", `${top}px`);
      chat?.style.setProperty("--chat-height", `${height}px`);
      // The home indicator is under the keyboard, so the panel needs no
      // room for it.
      chat?.setAttribute("data-covered", "");
    };
    const unfit = () => {
      if (!chat) return;
      const covered = chat.hasAttribute("data-covered");
      chat.style.removeProperty("--chat-top");
      chat.style.removeProperty("--chat-height");
      chat.removeAttribute("data-covered");
      if (!covered) return;
      // The panel grows back over the place the keyboard leaves, which
      // stays filled (panel.module.scss) until it has.
      chat.setAttribute("data-keyboard", "going");
      const gone = () => {
        if (chat.getAttribute("data-keyboard") === "going") chat.removeAttribute("data-keyboard");
      };
      const grow = chat
        .querySelector("#chat-panel")
        ?.getAnimations()
        .find(
          (animation) =>
            animation instanceof CSSTransition && animation.transitionProperty === "height",
        );
      if (!grow) return gone();
      grow.finished.then(gone, gone);
    };
    const typing = () =>
      document.activeElement instanceof HTMLTextAreaElement &&
      chat?.contains(document.activeElement);

    const fit = () => {
      if (!chat || !viewport) return;
      if (Math.abs(viewport.scale - 1) > 0.01) return unfit();
      const full = document.documentElement.clientHeight;
      const covered = full - viewport.height;
      // A keyboard Safari has yet to report gone, once the field has let
      // go, is ignored: the panel is already on its way back.
      if (covered > 1 && typing()) {
        window.clearTimeout(noKeyboard);
        expected = null;
        chat.removeAttribute("data-keyboard");
        rememberKeyboard(store, screenNow(), covered);
        return place(viewport.offsetTop, viewport.height);
      }
      if (covered > 1 && !isTouchScreen()) {
        // Anything else that covers the page on a desktop.
        return place(viewport.offsetTop, viewport.height);
      }
      if (expected !== null) return place(0, Math.max(0, full - expected));
      unfit();
    };

    // A keyboard is on its way: the panel shrinks for it, quickly, and
    // waits for Safari to report it. None comes with a hardware keyboard,
    // or from a touch that never focuses the field, and the panel grows
    // back.
    const foresee = () => {
      if (!chat || !viewport || !isTouchScreen()) return;
      if (Math.abs(viewport.scale - 1) > 0.01) return;
      if (document.documentElement.clientHeight - viewport.height > 1) return;
      window.clearTimeout(noKeyboard);
      noKeyboard = window.setTimeout(() => {
        expected = null;
        chat.removeAttribute("data-keyboard");
        fit();
      }, keyboardWaitMs);
      if (expected !== null) return;
      expected = expectedKeyboard(store, screenNow());
      chat.setAttribute("data-keyboard", "coming");
      fit();
    };
    // The shrink moves the field up from under the finger, so the tap would
    // land on the scrim as it lifts, and close the chat. So a tap that
    // starts on the field, while it does not have focus, is taken over:
    // its own click is cancelled, and the field takes focus as the finger
    // lifts, which still raises the keyboard. A touch that moves, a scroll,
    // is left alone. A tap on the field once it has focus places the caret
    // as usual.
    let tap: { field: HTMLTextAreaElement; x: number; y: number } | null = null;
    const onTouchStart = (event: TouchEvent) => {
      const field = event.target;
      tap = null;
      if (!(field instanceof HTMLTextAreaElement) || field === document.activeElement) return;
      if (event.touches.length !== 1) return;
      const { clientX, clientY } = event.touches[0];
      tap = { field, x: clientX, y: clientY };
      foresee();
    };
    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!tap || !touch) return;
      if (Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) > tapSlopPx) tap = null;
    };
    const onTouchCancel = () => {
      tap = null;
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (!tap) return;
      const { field } = tap;
      tap = null;
      event.preventDefault();
      // iOS scrolls the page to a field that takes focus inside a fixed
      // panel, even one well clear of the keyboard, and the page lock then
      // snaps it back: the view lurched as the keyboard opened.
      field.focus({ preventScroll: true });
    };
    const onFocusIn = (event: FocusEvent) => {
      if (event.target instanceof HTMLTextAreaElement) foresee();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLTextAreaElement)) return;
      window.clearTimeout(noKeyboard);
      expected = null;
      chat?.removeAttribute("data-keyboard");
      // Focus leaves before it lands, so the field has not let go yet.
      queueMicrotask(fit);
    };

    fit();
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    chat?.addEventListener("touchstart", onTouchStart, { passive: true });
    chat?.addEventListener("touchmove", onTouchMove, { passive: true });
    chat?.addEventListener("touchend", onTouchEnd, { passive: false });
    chat?.addEventListener("touchcancel", onTouchCancel);
    chat?.addEventListener("focusin", onFocusIn);
    chat?.addEventListener("focusout", onFocusOut);

    return () => {
      unlock();
      chat?.style.removeProperty("--scrollbar-gap");
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
      chat?.removeEventListener("touchstart", onTouchStart);
      chat?.removeEventListener("touchmove", onTouchMove);
      chat?.removeEventListener("touchend", onTouchEnd);
      chat?.removeEventListener("touchcancel", onTouchCancel);
      chat?.removeEventListener("focusin", onFocusIn);
      chat?.removeEventListener("focusout", onFocusOut);
      window.clearTimeout(noKeyboard);
      unfit();
      chat?.removeAttribute("data-keyboard");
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
      {open ? <h2 className="sr-only">Janice Summers</h2> : null}
      <div
        ref={portrait}
        className={styles.portrait}
        data-frame=""
        suppressHydrationWarning
      >
        {/* Line art: at the default quality the outlines smear into blocks.
            The portrait is in view on every page, so its pictures load at
            once, behind the page's own: a lazy load could make the frame
            wait long enough to fade in. */}
        <Image
          src={screen}
          alt=""
          sizes={portraitSizes}
          quality={90}
          loading="eager"
          fetchPriority="low"
          data-part=""
          className={styles.screen}
        />
        <div className={styles.view}>
          <div className={styles.face}>
            <Image
              src={janice}
              alt=""
              sizes={spriteSizes}
              quality={90}
              loading="eager"
              fetchPriority="low"
              data-part=""
              className={styles.sprite}
              style={{
                width: `${sheetColumns * 100}%`,
                height: `${sheetRows * 100}%`,
                transform: `translate(${(-100 * (mouth % sheetColumns)) / sheetColumns}%, ${
                  (-100 * Math.floor(mouth / sheetColumns)) / sheetRows
                }%)`,
              }}
            />
          </div>
        </div>
        {/* The screen's sign-on effects, over Janice and under the frame. */}
        <div className={styles.glass} />
        {/* The frame, over the screen, with the screen cut out of it. */}
        <Image
          src={monitor}
          alt=""
          sizes={portraitSizes}
          quality={90}
          loading="eager"
          fetchPriority="low"
          data-part=""
          className={styles.monitor}
        />
        <button
          ref={plate}
          type="button"
          className={styles.plate}
          aria-expanded={open}
          // The name starts with the button's word, so a voice command that
          // reads the button still finds it, and goes on to say whom and what.
          aria-label={open ? "Close chat" : "Talk to Janice"}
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
          <span className={styles.word}>{open ? "Close" : "Talk"}</span>
        </button>
      </div>
      {/* The page's channel change, over her monitor too. */}
      <ChannelChange className={styles.roll} />
      {mounted ? (
        <Panel
          open={open}
          onClose={close}
          returnFocus={returnFocus}
          onTalking={setTalking}
        />
      ) : null}
    </div>
  );
}
