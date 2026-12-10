import Image from "next/image";
import type { ReactNode } from "react";
import holder from "./holder.webp";
import screen from "./screen.webp";
import styles from "./holder.module.scss";

// The tube is never wider than $holder-width (_motion.scss). The sheets are
// 502 pixels wide, so a 1x screen gets a smaller file and a phone the whole one.
const sheetSizes = "18rem";

export function Holder({
  aside = false,
  preload = false,
  className,
  children,
}: {
  aside?: boolean;
  // A page's own sizing for the tube in its layout.
  className?: string;
  // The tube is in the first view. Both sheets preload together.
  preload?: boolean;
  children?: ReactNode;
}) {
  const Tag = aside ? "aside" : "div";

  // The bezel and the glass are one frame, shown whole (see frame-reveal.ts).
  // The feed inside stays visible.
  return (
    <Tag className={className ? `${styles.holder} ${className}` : styles.holder} data-frame="" suppressHydrationWarning>
      <div className={styles.screen}>{children}</div>
      <Image
        src={holder}
        alt=""
        sizes={sheetSizes}
        preload={preload}
        data-part=""
        className={styles.bezel}
      />
      <Image
        src={screen}
        alt=""
        sizes={sheetSizes}
        preload={preload}
        data-part=""
        className={styles.frame}
      />
    </Tag>
  );
}
