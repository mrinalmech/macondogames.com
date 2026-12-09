"use client";

import { useEffect } from "react";
import Link from "next/link";
import { StatusTitle } from "@/components/shared/status-title/status-title";
import { site } from "@/lib/site";
import styles from "./status-page.module.scss";

// A page that throws keeps the site's header, footer, and colors instead of
// Next's bare fallback. A server error shows only its digest, which matches
// the line in the server's log.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <main className="flex flex-1 flex-col">
      <title>{`Something went wrong | ${site.name}`}</title>
      <article className={styles.page} data-floor>
        <div className={styles.inner}>
          <StatusTitle text="ERROR" meaning="Something went wrong" />
          <p className={styles.tagline}>We are experiencing technical difficulties</p>
          <p className={styles.copy}>This page hit an error. Trying again often fixes it.</p>
          <p className={styles.actions}>
            <button type="button" onClick={retry} className={styles.button}>
              Try again
            </button>
            <Link href="/" className={styles.button}>
              Back to the home page
            </Link>
          </p>
          {digest && <p className={styles.copy}>Error reference: {digest}</p>}
        </div>
      </article>
    </main>
  );
}
