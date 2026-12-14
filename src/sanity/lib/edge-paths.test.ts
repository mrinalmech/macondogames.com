import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import edgePaths from "./edge-paths.json";

// A publish clears edgePaths.pages from CloudFront (clear-edge.ts), and a
// deploy clears those and edgePaths.deployToo (deploy.yml). An address
// neither list covers keeps its old copy at the edge until its s-maxage.

const root = process.cwd();
const appDir = path.join(root, "src/app");
const publicDir = path.join(root, "public");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? files(full) : [full];
  });
}

// What the address of each page, route, and metadata file under src/app
// looks like to CloudFront. Route groups add nothing, and a dynamic segment
// stands for any value. /api and /admin are never cached, and neither is the
// catch-all 404, which renders per request.
function appAddresses() {
  const addresses: { address: string; page: boolean }[] = [];
  for (const file of files(appDir)) {
    const relative = path.relative(appDir, file).split(path.sep);
    const name = relative.pop() as string;
    if (relative.some((segment) => segment.startsWith("[..."))) continue;
    const segments = relative
      .filter((segment) => !/^\(.*\)$/.test(segment))
      .map((segment) => (segment.startsWith("[") ? "any-value" : segment));
    const at = (last?: string) => `/${[...segments, ...(last ? [last] : [])].join("/")}`;

    if (/^page\.tsx?$/.test(name)) addresses.push({ address: at(), page: true });
    else if (/^route\.ts$/.test(name)) addresses.push({ address: at(), page: false });
    else if (name === "robots.ts") addresses.push({ address: at("robots.txt"), page: false });
    else if (name === "sitemap.ts") addresses.push({ address: at("sitemap.xml"), page: false });
    else if (/^opengraph-image\.(jpg|png)$/.test(name)) {
      addresses.push({ address: `${at(name)}?a1b2c3`, page: false });
    }
  }
  return addresses.filter(({ address }) => !/^\/(api|admin)(\/|$)/.test(address));
}

function publicAddresses() {
  return files(publicDir).map((file) => `/${path.relative(publicDir, file).split(path.sep).join("/")}`);
}

function covers(paths: string[], address: string) {
  return paths.some((entry) =>
    entry.endsWith("*") ? address.startsWith(entry.slice(0, -1)) : address === entry,
  );
}

const deploy = [...edgePaths.pages, ...edgePaths.deployToo];

describe("the paths cleared from CloudFront", () => {
  it("cover every page, with and without its navigation data, on a publish", () => {
    const pages = appAddresses().filter(({ page }) => page);
    expect(pages.map(({ address }) => address)).toContain("/blog/any-value");

    for (const { address } of pages) {
      expect(covers(edgePaths.pages, address), address).toBe(true);
      const query = address === "/" ? "/?_rsc=a1b2c" : `${address}?_rsc=a1b2c`;
      expect(covers(edgePaths.pages, query), query).toBe(true);
    }
    // Built from the posts, so a publish changes them too.
    for (const address of ["/llms.txt", "/llms-full.txt", "/sitemap.xml"]) {
      expect(covers(edgePaths.pages, address), address).toBe(true);
    }
  });

  // A comment shows on its post, in the copy an open post checks for new
  // ones, and as a count on the blog index.
  it("cover the blog index and every post, with their navigation data and comments, for a comment", () => {
    expect(appAddresses().map(({ address }) => address)).toContain("/blog/any-value/comments.json");
    for (const address of [
      "/blog",
      "/blog?_rsc=a1b2c",
      "/blog/any-value",
      "/blog/any-value?_rsc=a1b2c",
      "/blog/any-value/comments.json",
    ]) {
      expect(covers(edgePaths.comments, address), address).toBe(true);
    }
    expect(edgePaths.comments.every((entry) => edgePaths.pages.includes(entry))).toBe(true);
  });

  it("cover every route, metadata file, and public file on a deploy", () => {
    const addresses = [...appAddresses().map(({ address }) => address), ...publicAddresses()];
    expect(addresses).toContain("/press/global-steel-castle.png");

    for (const address of addresses) expect(covers(deploy, address), address).toBe(true);
  });

  // Every resized picture dropped from the edge is resized again by the
  // small origin, and a page waiting on several timed out. Their addresses
  // change with their content, except Steam's capsule.
  it("keep the scripts and the resized pictures, except Steam's capsule", () => {
    expect(deploy).not.toContain("/*");
    const underNext = deploy.filter((entry) => entry.startsWith("/_next"));
    expect(underNext).toEqual(["/_next/image?url=https%3A%2F%2Fshared.fastly.steamstatic.com*"]);
  });

  // CloudFront allows 15 wildcard paths in progress at once. A deploy's
  // invalidation, or two publishes close together, must fit.
  it("fit CloudFront's limit on wildcard paths in progress", () => {
    const wildcards = (paths: string[]) => paths.filter((entry) => entry.includes("*")).length;
    expect(wildcards(deploy)).toBeLessThanOrEqual(15);
    expect(wildcards(edgePaths.pages) * 2).toBeLessThanOrEqual(15);
  });
});
