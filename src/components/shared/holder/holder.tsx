import Image from "next/image";
import type { ReactNode } from "react";
import holder from "./holder.webp";
import screen from "./screen.webp";
import styles from "./holder.module.scss";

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
        unoptimized
        preload={preload}
        data-part=""
        className={styles.bezel}
      />
      <Image
        src={screen}
        alt=""
        unoptimized
        preload={preload}
        data-part=""
        className={styles.frame}
      />
    </Tag>
  );
}
