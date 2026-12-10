import { cacheLife } from "next/cache";
import { yearLife } from "./year-life";

// Cached until New Year, so every page keeps the year in its prerendered
// shell and CloudFront can cache the whole page.
export async function CopyrightYear() {
  "use cache";
  const { year, revalidate, expire } = yearLife(new Date());
  cacheLife({ revalidate, expire });
  return year;
}
