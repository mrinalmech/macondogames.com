"use client";

import { ChromeFilters, ChromeLetters } from "@/components/shared/chrome-letters/chrome-letters";
import chrome from "@/components/shared/chrome-letters/chrome-letters.module.scss";
import styles from "./blog-title.module.scss";

export function BlogTitle() {
  return (
    <div className={styles.title}>
      <ChromeFilters />
      <h1 className={chrome.heading}>
        <ChromeLetters
          text="BLOG"
          plateClassName={styles.line}
          shineClassName={styles.line}
          bigStarClassName={styles.bigStar}
          smallStarClassName={styles.smallStar}
        />
      </h1>
    </div>
  );
}
