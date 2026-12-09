"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BrandIcon } from "@/components/shared/brand-icon/brand-icon";
import type { Brand } from "@/components/shared/brand-icon/brand-icons";
import { VcrMark } from "@/components/shared/vcr-mark/vcr-mark";
import { VcrNav } from "@/components/shared/vcr-nav-link/vcr-nav-link";
import { gaId } from "@/lib/analytics";
import { reopenConsent } from "@/lib/consent";
import { navLinks, socialLinks } from "@/lib/site";
import styles from "./footer.module.scss";

const brands = {
  Steam: "steam",
  X: "x",
  Facebook: "facebook",
  Instagram: "instagram",
  YouTube: "youtube",
  Discord: "discord",
  Twitch: "twitch",
} satisfies Record<(typeof socialLinks)[number]["label"], Brand>;

export function Footer({ year }: { year: ReactNode }) {
  const pathname = usePathname();

  return (
    <footer className={`${styles.footer} mt-auto`}>
      <div className={styles.group}>
        <VcrNav
          label="Footer"
          links={navLinks}
          pathname={pathname}
          className="flex items-center justify-center gap-1"
          linkClassName={styles.navLink}
        />
        <ul className={styles.social}>
          {socialLinks.map(({ href, label }) => (
            <li key={href}>
              <a
                aria-label={label}
                className={styles.iconLink}
                href={href}
                target="_blank"
                rel="noreferrer"
              >
                <VcrMark render={() => <BrandIcon brand={brands[label]} />} />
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
