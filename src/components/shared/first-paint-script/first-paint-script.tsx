"use client";

import { useSyncExternalStore } from "react";

const noChange = () => () => {};

// The scripts that run before the first paint (lib/first-paint), inlined in
// <head>. The parser runs them as the server's HTML arrives, and hydration
// keeps that element. A 404 arrives as Next's bare error shell, and the
// browser draws the whole page itself: React never runs a script it creates,
// and warns about one. So the script is drawn only on the server and while
// hydrating, and the browser's own render leaves it out. The 404 page does
// without the scripts: the cookie banner reads its cookie once React runs.
export function FirstPaintScript({ html }: { html: string }) {
  const fromServer = useSyncExternalStore(
    noChange,
    () => false,
    () => true,
  );
  return fromServer ? <script dangerouslySetInnerHTML={{ __html: html }} /> : null;
}
