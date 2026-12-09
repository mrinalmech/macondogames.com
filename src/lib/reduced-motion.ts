import { useEffect, useState } from "react";

// The visitor's reduced-motion setting, for the browser. The scripts that run
// before the first paint (lib/first-paint) are strings and keep their own copy
// of the query.
export const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

export function prefersReducedMotion() {
  return window.matchMedia(reducedMotionQuery).matches;
}

// The setting as React state, following it if the visitor changes it.
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(reducedMotionQuery);
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}
