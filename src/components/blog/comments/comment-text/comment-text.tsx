import { Fragment } from "react";
import { paragraphs, splitLinks } from "./links";
import styles from "./comment-text.module.scss";

// A comment's words, as written. Links a visitor posts are marked as theirs
// (ugc) and pass no ranking (nofollow).
export function CommentText({ text }: { text: string }) {
  return (
    <div className={styles.text}>
      {paragraphs(text).map((paragraph, index) => (
        <p key={index}>
          {paragraph.split("\n").map((line, row) => (
            <Fragment key={row}>
              {row > 0 ? <br /> : null}
              {splitLinks(line).map((piece, part) =>
                piece.href ? (
                  <a key={part} href={piece.href} rel="nofollow ugc noopener" className={styles.link}>
                    {piece.text}
                  </a>
                ) : (
                  <Fragment key={part}>{piece.text}</Fragment>
                ),
              )}
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  );
}
