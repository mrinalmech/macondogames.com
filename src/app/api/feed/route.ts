import { connection } from "next/server";
import { loadFeed } from "@/components/shared/feed/load-feed";

// The social feed for the tube beside the blog and on the home page. The
// browser asks once per visit and then polls (feed-store.ts). The server
// asks Steam and Instagram at most once a minute (load-feed.ts).
//
// connection() keeps this out of the build, which has no Instagram token.
export async function GET() {
  await connection();
  return Response.json(await loadFeed(), { headers: { "Cache-Control": "no-store" } });
}
