import type { Metadata } from "next";
import { Policy } from "@/components/privacy/policy/policy";
import { PrivacyTitle } from "@/components/privacy/privacy-title/privacy-title";
import styles from "./page.module.scss";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "The privacy policy for macondogames.com, the site of Macondo Games in India.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <main className="flex flex-1 flex-col">
      <article className={styles.page} data-floor>
        <div className={styles.inner}>
          <PrivacyTitle />
          <Policy />
        </div>
      </article>
    </main>
  );
}
