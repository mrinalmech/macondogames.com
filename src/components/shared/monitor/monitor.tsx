import Image from "next/image";
import type { ReactNode } from "react";
import { BlogImage } from "@/components/shared/blog-image/blog-image";
import type { SanityImage } from "@/sanity/types";
import housingBottom from "./housing-bottom.png";
import housingTop from "./housing-top.png";
import monitor from "./monitor.png";
import styles from "./monitor.module.scss";

// The blog column. A narrower monitor passes the width it paints.
const columnSizes = {
  bezel: "(min-width: 48rem) 52rem, (min-width: 40rem) calc(100vw - 19rem), calc(100vw - 2.5rem)",
  screen: "(min-width: 54rem) 45rem, 88vw",
};

export function Monitor({
  image,
  preload = false,
  compact = false,
  sizes = columnSizes,
  control = null,
  children,
}: {
  image?: SanityImage | null;
  // The monitor is in the first view. Every plate preloads together, so
  // none waits on another. Pass the same to a ReadMore control.
  preload?: boolean;
  // A card in a row: the text sits closer to the rails.
  compact?: boolean;
  sizes?: { bezel: string; screen: string };
  control?: ReactNode;
  children: ReactNode;
}) {
  // Two frames, each shown whole (see frame-reveal.ts): the bezel with its
  // picture, and the housing. The post text in the housing stays visible.
  return (
    <div className={compact ? `${styles.stack} ${styles.compact}` : styles.stack}>
      {image?.asset?.url ? (
        <span className={styles.monitor} data-frame="" suppressHydrationWarning>
          <span className={styles.screen} data-part="">
            <BlogImage image={image} preload={preload} frame sizes={sizes.screen} />
          </span>
          <Image
            src={monitor}
            alt=""
            preload={preload}
            sizes={sizes.bezel}
            data-part=""
            className={styles.bezel}
          />
        </span>
      ) : null}
      <div className={styles.housing} data-frame="" suppressHydrationWarning>
        <div className={styles.cap} aria-hidden>
          <Image
            src={housingTop}
            alt=""
            sizes={sizes.bezel}
            quality={90}
            preload={preload}
            data-part=""
            className={styles.plate}
          />
        </div>
        <div className={styles.body}>
          <span className={styles.railLeft} data-part="" aria-hidden />
          <span className={styles.railRight} data-part="" aria-hidden />
          {children}
        </div>
        <div className={styles.base}>
          <Image
            src={housingBottom}
            alt=""
            sizes={sizes.bezel}
            quality={90}
            preload={preload}
            data-part=""
            className={styles.plate}
          />
          {control}
        </div>
      </div>
    </div>
  );
}
