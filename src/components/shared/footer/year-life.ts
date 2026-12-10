// How long the footer's year stays cached. It revalidates at the next New
// Year (UTC), so the year turns over without a deploy, and the page around it
// stays prerendered: a cache that expires within 5 minutes would make the
// year a hole filled on every request.

const minRevalidate = 60;
// Long enough past the turn that a page nobody visited over New Year is
// regenerated on its next visit rather than served stale for good.
const expireAfter = 24 * 60 * 60;

export function yearLife(now: Date) {
  const nextYear = Date.UTC(now.getUTCFullYear() + 1, 0, 1);
  const revalidate = Math.max(minRevalidate, Math.ceil((nextYear - now.getTime()) / 1000));

  return {
    year: now.getUTCFullYear(),
    revalidate,
    expire: revalidate + expireAfter,
  };
}
