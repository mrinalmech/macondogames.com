import { revalidateTag } from "next/cache";
import { sanityCacheTag } from "@/sanity/lib/cache-tag";
import { notifyReplies } from "@/lib/comments/notify-replies";
import { clearEdge, clearEdgeSoon } from "@/sanity/lib/clear-edge";
import { secretMatches } from "@/sanity/lib/revalidate-secret";

export async function POST(request: Request) {
  const provided = request.headers.get("x-revalidate-secret");
  if (!secretMatches(provided, process.env.REVALIDATE_SECRET)) {
    return new Response(null, { status: 401 });
  }

  revalidateTag(sanityCacheTag, { expire: 0 });
  // CloudFront holds the pages until told to drop them. A comment's change
  // (?soon=1) waits a few minutes, so a run of approvals clears it once.
  const soon = new URL(request.url).searchParams.get("soon") === "1";
  let edge: boolean | "soon";
  if (soon) {
    clearEdgeSoon();
    edge = "soon";
  } else {
    edge = await clearEdge();
  }
  const notified = await notifyReplies();
  return Response.json({ revalidated: true, edge, notified });
}
