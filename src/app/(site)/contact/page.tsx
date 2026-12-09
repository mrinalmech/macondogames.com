import type { Metadata } from "next";
import { Channels } from "@/components/contact/channels/channels";
import { ContactForm } from "@/components/contact/contact-form/contact-form";
import { ContactTitle } from "@/components/contact/contact-title/contact-title";
import { site } from "@/lib/site";
import styles from "./page.module.scss";

export const metadata: Metadata = {
  title: "Contact",
  description: `Reach Macondo Games, the independent studio in India. Send a message here or email ${site.email}.`,
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <main className="flex flex-1 flex-col">
      <article className={styles.page} data-floor>
        <div className={styles.inner}>
          <ContactTitle />
          <div className={styles.layout}>
            <ContactForm />
            <Channels />
          </div>
        </div>
      </article>
    </main>
  );
}
