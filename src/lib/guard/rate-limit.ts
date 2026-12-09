// A cap on requests per key (a visitor's address, say), kept in this
// server's memory. The site can run on more than one node, so a determined
// sender gets each node's share: the firewall's rate rule is the real limit,
// and this is a backstop that keeps a single runaway tab or script from
// running up a bill.

// Keys tracked at once. Past this the oldest is forgotten.
const keysMax = 10_000;

export function createRateLimit({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();

  // True when the key may send now, and counts it.
  return function allow(key: string, now = Date.now()) {
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }

    recent.push(now);
    // Re-inserting keeps the map in order of last use.
    hits.delete(key);
    hits.set(key, recent);
    if (hits.size > keysMax) hits.delete(hits.keys().next().value as string);
    return true;
  };
}
