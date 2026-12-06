import { jsonLd } from "@/lib/structured-data";

// Structured data for search engines and AI answer tools. The browser never
// runs it, so the Content Security Policy leaves it alone.
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}
