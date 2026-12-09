"use client";

import { ChromeFilters, ChromeLetters } from "@/components/shared/chrome-letters/chrome-letters";
import chrome from "@/components/shared/chrome-letters/chrome-letters.module.scss";
import styles from "./status-title.module.scss";

// The 404 and the error page wear the same chrome title as every other page.
// The chrome word is short, so the heading's label carries the full meaning
// for a screen reader. Each word has its own star offsets in the module, so a
// new word needs its own measurement there.
export function StatusTitle({ text, meaning }: { text: "404" | "ERROR"; meaning: string }) {
  return (
    <div className={styles.title} data-word={text}>
      <ChromeFilters />
      <h1 className={chrome.heading} aria-label={`${text}: ${meaning}`}>
        <ChromeLetters
          text={text}
          plateClassName={styles.line}
          shineClassName={styles.line}
          bigStarClassName={styles.bigStar}
          smallStarClassName={styles.smallStar}
        />
      </h1>
    </div>
  );
}
