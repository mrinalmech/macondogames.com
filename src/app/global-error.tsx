"use client";

import { useEffect } from "react";

// Shown only when a root layout itself throws, so it replaces the whole
// document and gets none of the site's stylesheets or fonts. The inline styles
// keep the site's navy and cyan, so it does not flash Next's default page.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#0e2442",
          color: "#e8eef4",
          fontFamily: "ui-monospace, monospace",
          textAlign: "center",
          padding: "2rem",
        }}
      >
        <title>Something went wrong | Macondo Games</title>
        <main>
          <h1 style={{ color: "#4de8e0", fontWeight: 400, textTransform: "uppercase" }}>
            Something went wrong
          </h1>
          <p>The site hit an error. Trying again often fixes it.</p>
          <p>
            <button
              type="button"
              onClick={retry}
              style={{
                padding: 0,
                border: 0,
                background: "none",
                color: "#4de8e0",
                font: "inherit",
                textDecoration: "underline",
                cursor: "pointer",
              }}
            >
              Try again
            </button>
          </p>
        </main>
      </body>
    </html>
  );
}
