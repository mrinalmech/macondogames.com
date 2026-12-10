import Image from "next/image";
import type { ReactNode } from "react";
import { BlogImage } from "@/components/shared/blog-image/blog-image";
import type { SanityImage } from "@/sanity/types";
import housingBottom from "./housing-bottom.png";
import housingTop from "./housing-top.png";
import monitor from "./monitor.png";
import styles from "./monitor.module.scss";

// The blog column. It is the whole row up to 52rem, then the tube joins it
// at 64rem, and it grows back to 52rem by 75rem. A narrower monitor passes
// the width it paints. The screen is 903 of the bezel's 1024 pixels, so 88%.
const columnSizes = {
  bezel:
    "(min-width: 75rem) 52rem, (min-width: 64rem) calc(100vw - 23.25rem), (min-width: 54.5rem) 52rem, calc(100vw - 2.5rem)",
  screen:
    "(min-width: 75rem) 46rem, (min-width: 64rem) calc(88vw - 20.5rem), (min-width: 54.5rem) 46rem, calc(88vw - 2.25rem)",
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
  // One frame, shown whole (see frame-reveal.ts): the bezel with its picture,
  // the housing, and the text in it wait for the bezel and the plates.
  return (
    <div
      className={compact ? `${styles.stack} ${styles.compact}` : styles.stack}
      data-frame=""
      suppressHydrationWarning
    >
      {image?.asset?.url ? (
        <span className={styles.monitor}>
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
      <div className={styles.housing}>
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
