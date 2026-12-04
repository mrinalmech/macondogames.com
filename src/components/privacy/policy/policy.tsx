import type { ReactNode } from "react";
import { site } from "@/lib/site";
import styles from "./policy.module.scss";

const updated = { iso: "2026-12-04", label: "4 December 2026" };

function Email() {
  return (
    <a className={styles.link} href={`mailto:${site.email}`}>
      {site.email}
    </a>
  );
}

function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className={styles.link} href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

export function Policy() {
  return (
    <div className={styles.body}>
      <p className={styles.updated}>
        Last updated <time dateTime={updated.iso}>{updated.label}</time>
      </p>

      <section className={styles.section}>
        <p>
          Macondo Games Pvt. Ltd. is an independent game studio in India, and
          runs macondogames.com. This page explains what the site collects, why, and what you
          can ask us to do with it.
        </p>
        <p>
          The short version: there are no accounts, no analytics, no ad trackers, and no
          cookies of our own. The only personal information we collect is what you choose to
          send us through the contact form.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>What we collect</h2>
        <h3 className={styles.subheading}>The contact form</h3>
        <p>
          When you send a message, we receive your name, your email address, the topic you
          pick, and your message. We use them only to read your message and reply to it. We
          don&apos;t add you to a mailing list, and we don&apos;t sell or share your details
          for marketing.
        </p>
        <h3 className={styles.subheading}>The spam check</h3>
        <p>
          The contact page uses Google reCAPTCHA to stop automated spam. To do that, Google
          collects information about your device and how you use the page, including your IP
          address. We only receive a score of how likely the message is to come from a person.
          Google&apos;s{" "}
          <External href="https://policies.google.com/privacy">Privacy Policy</External> and{" "}
          <External href="https://policies.google.com/terms">Terms of Service</External> apply
          to that check.
        </p>
        <h3 className={styles.subheading}>Server logs</h3>
        <p>
          Like any website, our hosting records basic details of each request: your IP
          address, your browser, the page you asked for, and when. We use them only to keep
          the site running and secure.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Services we use</h2>
        <p>These services handle information on our behalf or load in your browser:</p>
        <ul className={styles.list}>
          <li>
            <strong>Amazon Web Services</strong> hosts the site and delivers contact form
            messages by email, from its Mumbai, India region.
          </li>
          <li>
            <strong>Zoho Mail</strong> and <strong>Gmail</strong> hold the studio inbox where
            your messages arrive. They may store email outside India.
          </li>
          <li>
            <strong>Google reCAPTCHA</strong> runs the spam check on the contact page.
          </li>
          <li>
            <strong>Sanity</strong> stores our blog posts. Your browser connects to Sanity to
            pick up new posts, and some blog images load from Sanity&apos;s servers.
          </li>
          <li>
            <strong>Steam</strong> provides the store widget on the home page. It loads from
            Valve&apos;s servers, and Valve&apos;s privacy policy applies to it.
          </li>
        </ul>
        <p>
          Links to Steam, Instagram, YouTube, Discord, and other sites take you to services
          with their own privacy policies.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Cookies</h2>
        <p>
          We don&apos;t set any cookies. The Steam widget and Google reCAPTCHA may set their
          own, under their own policies.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>How long we keep it</h2>
        <p>
          We keep your messages for as long as we need them to answer you and continue the
          conversation, and delete them when you ask. Server logs are kept for a limited time
          and then deleted.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Your rights</h2>
        <p>
          Under India&apos;s Digital Personal Data Protection Act, 2023, and other laws that
          may apply where you live, you can ask us what personal information we hold about
          you, and ask us to correct or delete it. You can also withdraw your consent at any
          time. Email <Email /> and we&apos;ll respond as soon as we can.
        </p>
        <p>
          If you&apos;re not happy with our answer, you can complain to the Data Protection
          Board of India or to the data protection authority where you live.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Children</h2>
        <p>
          This site isn&apos;t aimed at children. If you&apos;re under 18, please ask a parent
          or guardian to contact us for you.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Changes</h2>
        <p>
          If we change how the site handles your information, we&apos;ll update this page and
          the date at the top.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Contact</h2>
        <p>
          Send questions about privacy to <Email />.
        </p>
      </section>
    </div>
  );
}
