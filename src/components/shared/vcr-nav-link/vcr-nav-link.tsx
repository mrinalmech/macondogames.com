import Link from "next/link";
import { isCurrentPage } from "@/lib/site";
import styles from "./vcr-nav-link.module.scss";

export function VcrNavLink({
  href,
  label,
  pathname,
  className,
}: {
  href: string;
  label: string;
  pathname: string;
  className?: string;
}) {
  const active = isCurrentPage(pathname, href);

  return (
    <Link
      href={href}
      className={className ? `${styles.link} ${className}` : styles.link}
      aria-current={active ? "page" : undefined}
    >
      <span className={styles.label}>{label}</span>
    </Link>
  );
}

export function VcrNav({
  label,
  links,
  pathname,
  className,
  linkClassName,
}: {
  label: string;
  links: readonly { href: string; label: string }[];
  pathname: string;
  className?: string;
  linkClassName?: string;
}) {
  return (
    <nav aria-label={label} className={className}>
      {links.map((link) => (
        <VcrNavLink key={link.href} pathname={pathname} className={linkClassName} {...link} />
      ))}
    </nav>
  );
}
