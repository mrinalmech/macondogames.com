import type { Metadata } from "next";
import Link from "next/link";
import { StatusTitle } from "@/components/shared/status-title/status-title";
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
          <StatusTitle text="404" meaning="Page not found" />
          <p className={styles.tagline}>No signal on this channel</p>
          <p className={styles.copy}>That page is not here. It may have moved, or the link may be wrong.</p>
          <p className={styles.actions}>
            <Link href="/" className={styles.button}>
              Back to the home page
            </Link>
          </p>
        </div>
      </article>
    </main>
  );
}
