import type { ReactNode } from "react";
import { cx } from "@/lib/class-names";
import styles from "./vcr-mark.module.scss";

// Its holder includes the vcr-mark-holder mixin, and the mark is its child.
export function VcrMark({
  render,
  display = "flex",
  className,
  hidden = false,
}: {
  render: () => ReactNode;
  display?: "flex" | "block";
  className?: string;
  hidden?: boolean;
}) {
  const mark = cx(styles.mark, display === "block" && styles.block, className);

  return (
    <span className={mark} aria-hidden={hidden || undefined}>
      <span className={`${styles.ghost} ${styles.chroma}`} aria-hidden="true">
        {render()}
      </span>
      <span className={`${styles.ghost} ${styles.signal}`} aria-hidden="true">
        {render()}
      </span>
      <span className={styles.face}>{render()}</span>
    </span>
  );
}
