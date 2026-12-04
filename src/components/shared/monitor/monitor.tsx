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
  priority = false,
  compact = false,
  sizes = columnSizes,
  control = null,
  children,
}: {
  image?: SanityImage | null;
  priority?: boolean;
  // A card in a row: the text sits closer to the rails.
  compact?: boolean;
  sizes?: { bezel: string; screen: string };
  control?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={compact ? `${styles.stack} ${styles.compact}` : styles.stack}>
      {image?.asset?.url ? (
        <span className={styles.monitor}>
          <span className={styles.screen}>
            <BlogImage image={image} priority={priority} frame sizes={sizes.screen} />
          </span>
          <Image
            src={monitor}
            alt=""
            priority={priority}
            fetchPriority={priority ? "high" : "auto"}
            sizes={sizes.bezel}
            className={styles.bezel}
          />
        </span>
      ) : null}
      <div className={styles.housing}>
        <div className={styles.cap} aria-hidden>
          <Image src={housingTop} alt="" unoptimized className={styles.plate} />
        </div>
        <div className={styles.body}>
          <span className={styles.railLeft} aria-hidden />
          <span className={styles.railRight} aria-hidden />
          {children}
        </div>
        <div className={styles.base}>
          <Image src={housingBottom} alt="" unoptimized className={styles.plate} />
          {control}
        </div>
      </div>
    </div>
  );
}
