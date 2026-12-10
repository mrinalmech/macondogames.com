import { loadLlmsFull } from "@/lib/llms/load-llms";

// /llms.txt with every page's facts and the full text of every post.
export async function GET() {
  return new Response(await loadLlmsFull(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
