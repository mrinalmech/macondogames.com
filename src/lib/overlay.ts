import { useEffect, useRef } from "react";

// What an overlay (the mobile menu, the chat) does to the page behind it.

// The page stops scrolling and the nodes given turn inert. The scrollbar's
// width becomes padding, so the page keeps its place. Returns the gap, and a
// function that undoes it all.
export function lockPage(blocked: Iterable<HTMLElement | null>) {
  const nodes = [...blocked].filter((node): node is HTMLElement => node !== null);
  const gap = window.innerWidth - document.documentElement.clientWidth;
  for (const node of nodes) node.inert = true;
  document.body.style.overflow = "hidden";
  if (gap > 0) document.body.style.paddingRight = `${gap}px`;

  const unlock = () => {
    for (const node of nodes) node.inert = false;
    document.body.style.overflow = "";
    document.body.style.paddingRight = "";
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
