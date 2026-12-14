import type { ReactNode } from "react";
import { site } from "@/lib/site";
import styles from "./policy.module.scss";

const updated = { iso: "2026-12-15", label: "December 15, 2026" };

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
          Macondo Games Pvt. Ltd. is an independent game studio in India that
          runs macondogames.com. This page explains what the site collects, why, and what you
          can ask us to do with it.
        </p>
        <p>
          The short version: there are no accounts and no ad trackers. If you accept cookies,
          Google Analytics counts your visit. If you don&apos;t, it never loads. The only
          personal information we collect directly is what you choose to send us through the
          contact form, what you write in a comment on the blog, your email address if you sign
          up for studio news, and what you type to Janice, the site&apos;s chat.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>What we collect</h2>
        <h3 className={styles.subheading}>The contact form</h3>
        <p>
          When you send a message, we receive your name, your email address, the topic you
          pick, and your message. We use them only to read your message and reply to it. We
          don&apos;t add you to a mailing list unless you tick the box for studio news, and we
          don&apos;t sell or share your details for marketing.
        </p>
        <h3 className={styles.subheading}>Blog comments</h3>
        <p>
          When you comment on a blog post, we receive your name, your email address, and your
          comment. Your name and comment are shown on the post once we approve it, and the date
          with them. Your email address is never
          shown. We use it to tell one commenter from another, to approve comments from people
          whose earlier comments we approved, and, only if you tick the box, to email you when
          someone replies to your comment. Every reply email has a link to stop them.
        </p>
        <p>
          Until we approve it, your comment is kept in your browser&apos;s storage, so you can
          see it while it waits. If you tick &quot;Remember my name and email&quot;, those
          are kept there too, to fill in the form next time. Neither is a cookie, neither
          is sent to us again, and clearing your browser&apos;s site data removes both.
        </p>
        <h3 className={styles.subheading}>Studio news</h3>
        <p>
          If you sign up on the home page, or tick the box on the contact form, we receive
          your email address and the page you signed up from. Nothing is sent until you
          confirm the email we send you. After that we email you news about the studio and
          our games, a few times a year. Every email has a link to unsubscribe, and
          unsubscribing takes effect straight away. The emails go out through Kit, which
          records whether you open them and which links you follow.
        </p>
        <h3 className={styles.subheading}>The chat</h3>
        <p>
          Janice, the chat on every page, is an AI. When you send her a message, the
          conversation so far goes to Anthropic, whose Claude model writes her reply. We
          don&apos;t keep the conversation: it lives in your browser tab and is gone when you
          close it, and our server logs only how long each reply was. Anthropic keeps it for a
          limited time under its commercial terms and doesn&apos;t use it to train its
          models. On a phone or tablet, your browser&apos;s storage keeps how tall your
          on-screen keyboard is, so the chat can make room for it. That number never leaves
          your device. Please don&apos;t type personal details into the chat. To reach us,
          use the contact form.
        </p>
        <h3 className={styles.subheading}>The spam check</h3>
        <p>
          The contact form, the comment form, the studio news sign-up, and the chat use Google
          reCAPTCHA to stop automated spam. To do that, Google
          collects information about your device and how you use the page, including your IP
          address. We only receive a score of how likely you are to be a person.{" "}
          <External href="https://policies.google.com/privacy">Google&apos;s Privacy Policy</External>{" "}
          and{" "}
          <External href="https://policies.google.com/terms">Google&apos;s Terms of Service</External>{" "}
          apply
          to that check.
        </p>
        <h3 className={styles.subheading}>Analytics</h3>
        <p>
          If you accept cookies in the banner, the site loads Google Analytics. It records the
          pages you view, how far you scroll, the links you follow off the site, the site that
          sent you here, your country and region, and your browser and type of device. It also
          records a few things you do here, but never what you write: when a contact form
          message is sent, with the topic you picked; when you sign up for studio news, and
          from which page; which press kit files you download; and when you open the chat
          with Janice and send her a message, with the suggested question if you picked one.
          We see only totals, and we don&apos;t use them to identify you.
        </p>
        <p>
          We&apos;ve turned off Google signals, ads personalization, and city-level location in
          Google Analytics, and we don&apos;t share this data with Google for its own products.
          If you reject cookies, or never answer the banner, Google Analytics doesn&apos;t load
          at all.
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
            <strong>Amazon Web Services</strong> hosts the site and sends its emails: contact
            form messages, notes to us about new comments, and reply emails you ask for. It
            does so from its Mumbai, India region.
          </li>
          <li>
            <strong>Zoho Mail</strong> and <strong>Gmail</strong> hold the studio inbox where
            your messages arrive. They may store email outside India.
          </li>
          <li>
            <strong>Kit</strong> keeps the studio news mailing list and sends its emails. It
            stores your email address in the United States.
          </li>
          <li>
            <strong>Anthropic</strong> writes the chat&apos;s replies with its Claude model. It
            may process your messages outside India, including in the United States.
          </li>
          <li>
            <strong>Google reCAPTCHA</strong> runs the spam check on the contact form, the
            comment form, the studio news sign-up, and the chat.
          </li>
          <li>
            <strong>Google Analytics</strong> measures visits, only if you accept cookies.
            Google processes this data for us under its data processing terms, and may do so
            outside India and the EU, including in the United States.
          </li>
          <li>
            <strong>Sanity</strong> stores our blog posts and their comments, including
            commenters&apos; email addresses, which it keeps private. Your browser connects to
            Sanity to pick up new posts, and some blog images load from Sanity&apos;s servers.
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
        <h2 className={styles.heading}>Why we&apos;re allowed to</h2>
        <ul className={styles.list}>
          <li>
            <strong>Analytics</strong> runs only with your consent, which you can withdraw at
            any time.
          </li>
          <li>
            <strong>Your messages</strong> are used to answer you, which is what you asked us
            to do by writing.
          </li>
          <li>
            <strong>Comments</strong> are published because you asked us to publish them.
            Reply emails are sent only with your consent, which you withdraw with the link in
            each one.
          </li>
          <li>
            <strong>Chat messages</strong> are used to answer you, which is what you asked
            for by sending them.
          </li>
          <li>
            <strong>Studio news</strong> is sent only with your consent, which you give by
            confirming your email address and withdraw by unsubscribing.
          </li>
          <li>
            <strong>The spam check and server logs</strong> rely on our legitimate interest in
            keeping the site working and free of abuse.
          </li>
        </ul>
      </section>

      <section id="cookies" className={styles.section}>
        <h2 className={styles.heading}>Cookies</h2>
        <ul className={styles.list}>
          <li>
            <strong>consent</strong> is ours. It remembers whether you accepted or rejected
            analytics, so the banner doesn&apos;t ask on every page. It lasts six months.
          </li>
          <li>
            <strong>_ga</strong> and <strong>_ga_&lt;ID&gt;</strong> belong to Google
            Analytics and tell one visitor from another. They&apos;re set only after you
            accept, and last up to two years.
          </li>
          <li>
            <strong>Google reCAPTCHA</strong> may set its own cookie when you use the contact
            form, the comment form, the studio news sign-up, or the chat, as part of the spam
            check.
          </li>
          <li>
            <strong>The Steam widget</strong> on the home page may set Valve&apos;s own
            cookies, under Valve&apos;s policy.
          </li>
        </ul>
        <p>
          You can change your answer at any time with the Cookie settings link at the bottom
          of every page. Rejecting deletes the Google Analytics cookies from this site.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>How long we keep it</h2>
        <p>
          We keep your messages for as long as we need them to answer you and continue the
          conversation, and delete them when you ask. We keep a comment for as long as its post
          is up, and delete it, or remove your email address from it, when you ask. A comment
          we don&apos;t approve is never shown: we keep it, marked as spam or trash, so we can
          recognize repeat spam, and delete it when you ask. We keep your studio news
          subscription
          until you unsubscribe or ask us to delete it. Google Analytics keeps visit data for two
          months and then deletes it. Server logs are kept for a limited time and then
          deleted.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Your rights</h2>
        <p>
          Under India&apos;s Digital Personal Data Protection Act, 2023, and other laws that
          may apply where you live, you can ask us what personal information we hold about
          you, and ask us to correct or delete it. If you&apos;re in the EU or the UK, the
          GDPR also lets you restrict or object to how we use it, and ask for a copy you can
          take elsewhere. You can withdraw your consent at any time. Email <Email /> and
          we&apos;ll respond as soon as we can.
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
