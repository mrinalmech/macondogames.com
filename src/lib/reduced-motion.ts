import { useSyncExternalStore } from "react";

// The visitor's reduced-motion setting, for the browser. The scripts that run
// before the first paint (lib/first-paint) are strings and keep their own copy
// of the query.
export const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

export function prefersReducedMotion() {
  return window.matchMedia(reducedMotionQuery).matches;
}

function subscribe(onChange: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// The setting as React state, following it if the visitor changes it. A
// hydrating component starts from the server's answer (no preference), like
// its server render. One mounted later reads the setting in its first render.
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, prefersReducedMotion, () => false);
}
