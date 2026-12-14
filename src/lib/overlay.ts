import { useEffect, useRef } from "react";

// What an overlay (the mobile menu, the chat) does to the page behind it.

// Whether a touch drag on this node scrolls something inside the overlay,
// such as the chat's conversation, rather than the page.
function scrollsInside(node: EventTarget | null) {
  for (
    let element = node instanceof Element ? node : null;
    element && element !== document.body;
    element = element.parentElement
  ) {
    const { overflowY } = getComputedStyle(element);
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      element.scrollHeight > element.clientHeight
    )
      return true;
  }
  return false;
}

// The page stops scrolling and the nodes given turn inert. The scrollbar's
// width becomes padding, so the page keeps its place. Returns the gap, and a
// function that undoes it all.
//
// iOS Safari scrolls a page with `overflow: hidden` anyway: a drag on the
// overlay carries on to the page, and a field that raises the keyboard
// scrolls the page to itself. So a one-finger drag that scrolls nothing
// inside the overlay is cancelled, and a scroll that happens anyway is put
// back. Two fingers still zoom. The page is not pinned with `position:
// fixed`, which would carry the sticky header and grid off the screen.
export function lockPage(blocked: Iterable<HTMLElement | null>) {
  const nodes = [...blocked].filter((node): node is HTMLElement => node !== null);
  const root = document.documentElement;
  const { body } = document;
  const gap = window.innerWidth - root.clientWidth;
  for (const node of nodes) node.inert = true;
  // On <html> alone: with both, the body becomes a scroller of its own, and
  // the sticky header scrolls away with the page.
  root.style.overflow = "hidden";
  if (gap > 0) body.style.paddingRight = `${gap}px`;

  const left = window.scrollX;
  const top = window.scrollY;
  const stay = () => {
    if (window.scrollX !== left || window.scrollY !== top)
      window.scrollTo({ left, top, behavior: "instant" });
  };
  const hold = (event: TouchEvent) => {
    if (event.touches.length === 1 && !scrollsInside(event.target)) event.preventDefault();
  };
  window.addEventListener("scroll", stay, { passive: true });
  document.addEventListener("touchmove", hold, { passive: false });

  const unlock = () => {
    for (const node of nodes) node.inert = false;
    root.style.overflow = "";
    body.style.paddingRight = "";
    window.removeEventListener("scroll", stay);
    document.removeEventListener("touchmove", hold);
  };
  return { gap, unlock };
}

// Escape, pressed anywhere while the overlay is open, calls onEscape.
export function useEscape(open: boolean, onEscape: () => void) {
  const latest = useRef(onEscape);
  useEffect(() => {
    latest.current = onEscape;
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") latest.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);
}
