import { notFound } from "next/navigation";

// The site and the Studio each have their own root layout, so a URL that
// matches no route gets Next's bare 404 with no lang and no landmarks. This
// catch-all sends those URLs to (site)/not-found.tsx inside the site layout.
// Every real route is more specific and wins over it.

// The page only ever 404s, so it has no shell to validate.
export const instant = false;

export default function Missing() {
  notFound();
}
