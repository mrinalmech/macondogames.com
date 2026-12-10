import Image from "next/image";
import { description, featureList, studio } from "@/lib/game-copy";
import { companyLogo, downloads, gameLogo, shots } from "./assets";
import { DownloadLink } from "./download-link";
import monitor from "./monitor.webp";
import styles from "./kit.module.scss";

// The width the bezel paints at, from the page's columns: one shot across the
// whole row on a phone, one beside the narrow tube from 40rem, one beside the
// full tube from 48rem, and two across from 68rem ($shots-pair), where the row
// stops growing at 72rem.
const bezelColumn: [string, string][] = [
  ["(min-width: 68rem)", "25.25rem"],
  ["(min-width: 48rem)", "calc(100vw - 23.25rem)"],
  ["(min-width: 40rem)", "calc(100vw - 19rem)"],
  ["", "calc(100vw - 2.5rem)"],
];
const bezelSizes = bezelColumn.map(([media, width]) => `${media} ${width}`.trim()).join(", ");
// The shot fills the glass, 903 of the bezel's 1024 pixels across.
const shotSizes = bezelColumn
  .map(([media, width]) => `${media} calc(${width} * 0.882)`.trim())
  .join(", ");

export function Kit() {
  return (
    <div className={styles.body}>
      <section className={styles.section} id="description">
        <h2 className={styles.heading}>Description</h2>
        <p>{description}</p>
      </section>

      <section className={styles.section} id="features">
        <h2 className={styles.heading}>Features</h2>
        <ul className={styles.list}>
          {featureList.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </section>

      <section className={styles.section} id="studio">
        <h2 className={styles.heading}>About the studio</h2>
        {studio.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </section>

      <section className={styles.section} id="screenshots">
        <div className={styles.sectionHead}>
          <h2 className={styles.heading}>Screenshots</h2>
          <DownloadLink
            className={styles.download}
            href={downloads.screenshots.href}
            file={downloads.screenshots.filename}
          >
            {downloads.screenshots.label}
          </DownloadLink>
        </div>
        <ul className={styles.shots}>
          {shots.map((shot) => (
            <li key={shot.src}>
              {/* The shot and its bezel are one frame, shown whole (see frame-reveal.ts).
                  The shot's blurred preview fills the glass until the file arrives. */}
              <a
                className={styles.shot}
                href={shot.src}
                target="_blank"
                rel="noreferrer"
                data-frame=""
                suppressHydrationWarning
              >
                <span className={styles.screen} data-part="">
                  <Image
                    src={shot.image}
                    alt={shot.alt}
                    fill
                    sizes={shotSizes}
                    placeholder="blur"
                    data-preview=""
                    className={styles.picture}
                  />
                </span>
                <Image
                  src={monitor}
                  alt=""
                  sizes={bezelSizes}
                  data-part=""
                  className={styles.bezel}
                />
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} id="logos">
        <div className={styles.sectionHead}>
          <h2 className={styles.heading}>Logos</h2>
          <DownloadLink
            className={styles.download}
            href={downloads.logos.href}
            file={downloads.logos.filename}
          >
            {downloads.logos.label}
          </DownloadLink>
        </div>
        <div className={styles.logos}>
          {/* sizes is the image box. The frame crops the file's clear space, so the bitmap is wider than the ink.
              Each link opens the logo file, so its name says that. The navbar's home link is already
              called Macondo Games, and two links with one name must go to one place. */}
          <DownloadLink
            className={`${styles.logo} ${styles.company}`}
            href={companyLogo.src}
            file={companyLogo.src}
            target="_blank"
            rel="noreferrer"
          >
            <span className="sr-only">{companyLogo.label}</span>
            <span className={styles.frame}>
              <Image
                src={companyLogo.src}
                alt=""
                width={companyLogo.width}
                height={companyLogo.height}
                className={styles.companyLogo}
                quality={90}
                sizes="9.32rem"
              />
            </span>
          </DownloadLink>
          <DownloadLink
            className={`${styles.logo} ${styles.game}`}
            href={gameLogo.src}
            file={gameLogo.src}
            target="_blank"
            rel="noreferrer"
          >
            <span className="sr-only">{gameLogo.label}</span>
            <span className={styles.frame}>
              <Image
                src={gameLogo.src}
                alt=""
                width={gameLogo.width}
                height={gameLogo.height}
                className={styles.gameLogo}
                quality={90}
                sizes="27.84rem"
              />
            </span>
          </DownloadLink>
        </div>
      </section>
    </div>
  );
}