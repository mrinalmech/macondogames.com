import Image from "next/image";
import Link from "next/link";
import hover from "./hover.png";
import normal from "./normal.png";
import press from "./press.png";
import styles from "./read-more.module.scss";

// The face is at most 365/1203 of the widest plate, the 52rem blog column.
// The press face is 385 wide on the same scale.
const pressScale = 385 / 365;

export function ReadMore({
  href,
  title,
  preload = false,
  faceWidth = "16rem",
}: {
  href: string;
  title: string;
  // The plate is on a monitor in the first view. It preloads with the monitor.
  preload?: boolean;
  // The widest the face paints where this plate sits.
  faceWidth?: string;
}) {
  const faceSizes = faceWidth;
  const pressSizes = `calc(${faceWidth} * ${pressScale.toFixed(3)})`;

  return (
    <Link href={href} className={styles.button}>
      {/* The painted rest plate is hover.png; the painted pointer plate is normal.png.
          The rest plate is part of the monitor frame, so the frame waits for it.
          The other two show only under the pointer, so they load last. */}
      <Image
        src={hover}
        alt=""
        sizes={faceSizes}
        quality={90}
        preload={preload}
        data-part=""
        className={`${styles.face} ${styles.normal}`}
      />
      <Image
        src={normal}
        alt=""
        sizes={faceSizes}
        quality={90}
        fetchPriority="low"
        className={`${styles.face} ${styles.hover}`}
      />
      <Image
        src={press}
        alt=""
        sizes={pressSizes}
        quality={90}
        fetchPriority="low"
        className={`${styles.face} ${styles.press}`}
      />
      <span className="sr-only">Read more: {title}</span>
    </Link>
  );
}
