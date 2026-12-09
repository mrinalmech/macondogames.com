"use client";

import { usePathname } from "next/navigation";
import { useReducedMotion } from "@/lib/reduced-motion";
import styles from "./channel-change.module.scss";

// Moving to another page changes the channel: a VHS tracking band rolls up
// the screen through a burst of static. It plays on every change of page,
// the browser's back and forward included, but not on the page a visit
// lands on. Never under reduced motion. It is a layer that takes no clicks,
// so the new page is live at once.
//
// The layout plays it over the page, under the header, which holds still.
// Janice's monitor is outside the page's layer, so the chat plays a second
// copy clipped to her monitor. Both read the same count, so they agree.

let current: { path: string; roll: number | null } | null = null;
let rolls = 0;

// The roll for the page showing, or null for none. Asked again for the same
// page, it gives the same answer.
function rollFor(path: string) {
  if (current?.path === path) return current.roll;
  const roll = current === null ? null : ++rolls;
  current = { path, roll };
  return roll;
}

export function ChannelChange({ className }: { className?: string }) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  // The server renders every visitor's first page, so it keeps no count.
  const roll = typeof window === "undefined" ? null : rollFor(pathname);

  if (roll === null || reduced) return null;

  // A new key starts the roll over, even partway through the last one.
  return (
    <div
      key={roll}
      className={className ? `${styles.roll} ${className}` : styles.roll}
      data-channel-change=""
      aria-hidden="true"
    >
      <div className={styles.band} />
    </div>
  );
}
