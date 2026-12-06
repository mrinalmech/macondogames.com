"use client";

import { config } from "@fortawesome/fontawesome-svg-core";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faDiscord,
  faFacebookF,
  faInstagram,
  faSteam,
  faTwitch,
  faXTwitter,
  faYoutube,
} from "@fortawesome/free-brands-svg-icons";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { VcrMark } from "@/components/shared/vcr-mark";
import { VcrNav } from "@/components/shared/vcr-nav-link";
import { gaId } from "@/lib/analytics";
import { reopenConsent } from "@/lib/consent";
import { navLinks, socialLinks } from "@/lib/site";
import styles from "./footer.module.scss";

config.autoAddCss = false;

const icons = {
  Steam: faSteam,
  X: faXTwitter,
  Facebook: faFacebookF,
  Instagram: faInstagram,
  YouTube: faYoutube,
  Discord: faDiscord,
  Twitch: faTwitch,
} satisfies Record<(typeof socialLinks)[number]["label"], unknown>;

export function Footer({ year }: { year: ReactNode }) {
  const pathname = usePathname();

  return (
    <footer className={`${styles.footer} mt-auto`}>
      <div className={`${styles.group} edge-links`}>
        <VcrNav
          label="Footer"
          links={navLinks}
          pathname={pathname}
          className="flex items-center justify-center gap-1"
        />
        <ul className={styles.social}>
          {socialLinks.map(({ href, label }) => (
            <li key={href}>
              <a
                aria-label={label}
                className="vcr-icon-link"
                href={href}
                target="_blank"
                rel="noreferrer"
              >
                <VcrMark name="vcr-icon" render={() => <FontAwesomeIcon icon={icons[label]} />} />
              </a>
            </li>
          ))}
        </ul>
        <p className={styles.copy}>Copyright © {year} | Macondo Games Pvt. Ltd.</p>
        {/* Withdrawing consent has to be as easy as giving it, so the
            banner is one click away on every page. */}
        {gaId ? (
          <button type="button" className={styles.settings} onClick={reopenConsent}>
            Cookie settings
          </button>
        ) : null}
      </div>
    </footer>
  );
}
