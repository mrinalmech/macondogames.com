import Image from "next/image";
import { site } from "@/lib/site";
import frameBack from "./frame-back.webp";
import frameFront from "./frame-front.webp";
import styles from "./steam-widget.module.scss";

const { title, description, steamUrl } = site.featuredGame;

// Steam's small capsule for the game. 231px wide is the largest Steam serves
// in this shape.
const capsule =
  "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1073970/capsule_231x87.jpg";

// The site's own copy of Steam's store widget, laid out as Steam lays out its
// card so it sits in the same rails. Steam's widget came in a frame the page
// could not style, and Chrome 157+ cut its capsule in half (its .desc box
// clamps to the lines of text, ignoring the floated capsule).
export function SteamWidget() {
  return (
    <div className={styles.fit}>
      {/* One frame, shown whole (see frame-reveal.ts): the card waits for
          both rails and the capsule. */}
      <div className={styles.stage} data-frame="" suppressHydrationWarning>
        <div className={`${styles.bezel} ${styles.bezelBack}`} aria-hidden="true">
          {/* Baked at 2x for this box, so they skip the optimizer. */}
          <Image src={frameBack} alt="" fill unoptimized data-part="" className={styles.rail} />
        </div>
        <div className={styles.glass}>
          <div className={styles.card}>
            <p className={styles.name}>
              <a href={steamUrl} target="_blank" rel="noreferrer" className={styles.title}>
                {title}
              </a>{" "}
              <span className={styles.tail}>on Steam</span>
            </p>
            <div className={styles.desc}>
              <Image
                src={capsule}
                alt=""
                width={184}
                height={69}
                sizes="184px"
                quality={90}
                data-part=""
                className={styles.capsule}
              />
              <p className={styles.blurb}>{description}</p>
            </div>
            <svg className={styles.platform} viewBox="0 0 20 20" role="img" aria-label="Windows">
              <path d="M0 0h9.5v9.5H0zM10.5 0H20v9.5h-9.5zM0 10.5h9.5V20H0zM10.5 10.5H20V20h-9.5z" />
            </svg>
          </div>
          <div className={styles.purchase}>
            <p className={styles.date}>Available: To be announced</p>
            <a href={steamUrl} target="_blank" rel="noreferrer" className={styles.button}>
              Wishlist on Steam
            </a>
          </div>
        </div>
        <div className={`${styles.bezel} ${styles.bezelFront}`} aria-hidden="true">
          <Image src={frameFront} alt="" fill unoptimized data-part="" className={styles.rail} />
        </div>
      </div>
    </div>
  );
}
