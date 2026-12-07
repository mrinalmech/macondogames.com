import { useEffect, useState } from "react";

// The chat's motion, shared by the launcher and the panel. Opening, the
// portrait monitor docks at the top of the panel and the text monitor fades
// in under it. Closing runs it backwards.

// How long the portrait takes to move between the corner and the panel.
export const dockMs = 450;
export const dockEasing = "cubic-bezier(0.2, 0.8, 0.2, 1)";
// The text monitor and the scrim fade over this. Opening, the text monitor
// waits until the portrait is most of the way up.
export const fadeMs = 250;
export const fadeInDelayMs = 200;

export function useReducedMotion() {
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
