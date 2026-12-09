import type { Metadata } from "next";
import Link from "next/link";
import styles from "./status-page.module.scss";

export const metadata: Metadata = {
  title: "Page not found",
};

// Next's default 404 paints black text on the site's navy and has no main
// landmark. This one keeps the site's shell, colors, and headings.
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col">
      <article className={styles.page} data-floor>
        <div className={styles.inner}>
          <h1 className={styles.heading}>404: Page not found</h1>
          <p className={styles.copy}>That page is not here. It may have moved, or the link may be wrong.</p>
          <p className={styles.copy}>
            <Link href="/" className={styles.link}>
              Back to the home page
            </Link>
          </p>
        </div>
      </article>
    </main>
  );
}
