import { loadLlmsTxt } from "@/lib/llms/load-llms";

// The site in brief for AI tools (llmstxt.org). Prerendered like the pages.
export async function GET() {
  return new Response(await loadLlmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
