"use client";

import Link from "next/link";
import { gaId } from "@/lib/analytics";
import { setConsent, useConsent, useConsentReopened } from "@/lib/consent";
import styles from "./consent-banner.module.scss";

// Accept and Reject sit side by side and look the same. The page stays
// usable while the banner is up.
export function ConsentBanner() {
  const consent = useConsent();
  const reopened = useConsentReopened();

  if (!gaId) return null;
  if (consent !== undefined && consent !== "unset" && !reopened) return null;

  return (
    <section
      // Before hydration the answer is unknown, so the server's banner shows
      // only where consentScript marked <html> with data-consent-ask.
      data-pending={consent === undefined ? "" : undefined}
      // Reopened from the footer, the banner takes focus so a keyboard
      // visitor lands on the choice.
      ref={reopened ? (banner) => banner?.focus() : undefined}
      className={styles.banner}
      aria-labelledby="consent-heading"
      tabIndex={-1}
    >
      <div className={styles.copy}>
        <h2 id="consent-heading" className={styles.heading}>
          Cookies
        </h2>
        <p className={styles.text}>
          We&apos;d like to use Google Analytics to count visits and see which pages get
          read. It sets cookies only if you accept.{" "}
          <Link className={styles.link} href="/privacy#cookies">
            Privacy policy
          </Link>
        </p>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={() => setConsent("granted")}>
          Accept
        </button>
        <button type="button" className={styles.button} onClick={() => setConsent("denied")}>
          Reject
        </button>
      </div>
    </section>
  );
}
