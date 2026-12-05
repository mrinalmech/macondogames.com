"use client";

import { ChromeFilters, ChromeLetters } from "@/components/shared/chrome-letters/chrome-letters";
import chrome from "@/components/shared/chrome-letters/chrome-letters.module.scss";
import styles from "./privacy-title.module.scss";

export function PrivacyTitle() {
  return (
    <div className={styles.title}>
      <ChromeFilters />
      <h1 className={chrome.heading}>
        <ChromeLetters
          text="PRIVACY"
          plateClassName={styles.line}
          shineClassName={styles.line}
          bigStarClassName={styles.bigStar}
          smallStarClassName={styles.smallStar}
        />
      </h1>
    </div>
  );
}
