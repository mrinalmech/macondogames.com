import { revalidateTag } from "next/cache";
import { sanityCacheTag } from "@/sanity/lib/cache-tag";
import { notifyReplies } from "@/lib/comments/notify-replies";
import { clearEdge } from "@/sanity/lib/clear-edge";
import { secretMatches } from "@/sanity/lib/revalidate-secret";

export async function POST(request: Request) {
  const provided = request.headers.get("x-revalidate-secret");
  if (!secretMatches(provided, process.env.REVALIDATE_SECRET)) {
    return new Response(null, { status: 401 });
  }

  revalidateTag(sanityCacheTag, { expire: 0 });
  // CloudFront holds the pages until told to drop them. A comment's change
  // (?comment=1) shows only on the blog, so only the blog's pages go.
  const comment = new URL(request.url).searchParams.get("comment") === "1";
  const edge = await clearEdge(comment ? "comments" : "pages");
  const notified = await notifyReplies();
  return Response.json({ revalidated: true, edge, notified });
}
