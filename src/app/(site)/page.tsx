import { Features } from "@/components/home/features/features";
import { Hero } from "@/components/home/hero/hero";
import { LatestIntel } from "@/components/home/latest-intel/latest-intel";
import { ChromeFilters } from "@/components/shared/chrome-letters/chrome-letters";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      {/* The feature and Latest intel headings share these filters. One copy keeps the ids unique. */}
      <ChromeFilters />
      <Hero />
      <Features />
      <LatestIntel />
    </main>
  );
}
