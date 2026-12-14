import "server-only";
import { updateTag } from "next/cache";
import { notifyReplies } from "@/lib/comments/notify-replies";
import { site } from "@/lib/site";
import { sanityCacheTag } from "@/sanity/lib/cache-tag";
import { clearEdge, clearEdgeSoon } from "@/sanity/lib/clear-edge";

// Clears what the site holds of Sanity's content, after a Studio publish
// (bust-cache.ts) or a comment approved automatically (post-comment.ts).
// Only a server action may call it: updateTag works there alone.
//
// soon: a comment changed. The edge clears after a short wait, which the
// next few approvals join (clear-edge.ts). A post clears it at once.
export async function clearSite({ soon = false }: { soon?: boolean } = {}) {
  updateTag(sanityCacheTag);

  // This server is the live site in production, so it also clears the pages
  // CloudFront holds. The request below is how local dev clears the copy
  // cached on macondogames.com, which then clears CloudFront itself.
  if (process.env.NODE_ENV !== "development") {
    if (soon) clearEdgeSoon();
    else await clearEdge();
    // A newly approved reply may have someone to tell. Local dev leaves this
    // to the live site, which has the mail key and runs it on /api/revalidate.
    await notifyReplies();
    return;
  }
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) return;

  try {
    const response = await fetch(`${site.url}/api/revalidate${soon ? "?soon=1" : ""}`, {
      method: "POST",
      headers: { "x-revalidate-secret": secret },
      cache: "no-store",
    });
    if (!response.ok && response.status !== 404) {
      console.error(`Live site cache was not cleared (${response.status}).`);
    }
  } catch {
    console.error("Live site cache was not cleared.");
  }
}
