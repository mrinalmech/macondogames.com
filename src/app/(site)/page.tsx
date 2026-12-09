import type { Metadata } from "next";
import { Features } from "@/components/home/features/features";
import { Hero } from "@/components/home/hero/hero";
import { LatestIntel } from "@/components/home/latest-intel/latest-intel";
import { Newsletter } from "@/components/home/newsletter/newsletter";
import { ChromeFilters } from "@/components/shared/chrome-letters/chrome-letters";
import { JsonLd } from "@/components/shared/json-ld/json-ld";
import { graph, organization, videoGame, webSite } from "@/lib/structured-data";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <JsonLd data={graph(webSite(), organization(), videoGame())} />
      {/* The feature and Latest intel headings share these filters. One copy keeps the ids unique. */}
      <ChromeFilters />
      <Hero />
      <Features />
      <LatestIntel />
      <Newsletter />
    </main>
  );
}
