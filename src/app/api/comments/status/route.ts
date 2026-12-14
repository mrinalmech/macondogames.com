import { commentIdPrefix, isCommentKey } from "@/lib/comments/ids";
import { commentStore } from "@/lib/comments/store";
import { clientIp } from "@/lib/guard/client-ip";
import { createRateLimit } from "@/lib/guard/rate-limit";

// Where the comments this browser posted stand: waiting, approved, or gone
// (trashed, marked as spam, or deleted). The browser asks for its own
// comments by their random keys, which nobody else has, and the answer is
// the status alone.

export type CommentStanding = "pending" | "approved" | "removed";

const idsMax = 20;
const allow = createRateLimit({ limit: 60, windowMs: 10 * 60 * 1000 });

export async function GET(request: Request) {
  const keys = [
    ...new Set(
      (new URL(request.url).searchParams.get("ids") ?? "")
        .split(",")
        .map((key) => key.trim())
        .filter(Boolean),
    ),
  ];
  if (keys.length === 0 || keys.length > idsMax || !keys.every(isCommentKey)) {
    return Response.json({ error: "Bad ids." }, { status: 400 });
  }
  if (!allow(clientIp(request.headers) || "unknown")) {
    return Response.json({ error: "Too many requests." }, { status: 429 });
  }

  const store = commentStore();
  if (!store) {
    // Local dev never stored them, so they wait for good.
    if (process.env.NODE_ENV !== "production") {
      return Response.json({ statuses: Object.fromEntries(keys.map((key) => [key, "pending"])) });
    }
    console.error("Comments: SANITY_API_WRITE_TOKEN is not set.");
    return Response.json({ error: "Unavailable." }, { status: 503 });
  }

  try {
    const found = await store.fetch<{ _id: string; status: string | null }[]>(
      `*[_type == "comment" && _id in $ids] { _id, status }`,
      { ids: keys.map((key) => `${commentIdPrefix}${key}`) },
    );
    const byKey = new Map(found.map((entry) => [entry._id.slice(commentIdPrefix.length), entry.status]));
    const statuses = Object.fromEntries(
      keys.map((key): [string, CommentStanding] => {
        const status = byKey.get(key);
        return [key, status === "pending" || status === "approved" ? status : "removed"];
      }),
    );
    return Response.json({ statuses });
  } catch (error) {
    console.error("Comments: could not read their status.", error);
    return Response.json({ error: "Unavailable." }, { status: 503 });
  }
}
