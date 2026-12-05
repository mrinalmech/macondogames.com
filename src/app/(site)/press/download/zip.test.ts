import { readFile } from "node:fs/promises";
import path from "node:path";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { GET as logos } from "./logos/route";
import { GET as screenshots } from "./screenshots/route";

async function unzip(response: Response) {
  return unzipSync(new Uint8Array(await response.arrayBuffer()));
}

async function publicFile(src: string) {
  return new Uint8Array(await readFile(path.join(process.cwd(), "public", src)));
}

describe("press kit downloads", () => {
  it.each([
    ["logos", logos, "press-logos.zip", ["/press/company-logo.png", "/press/game-logo.png"]],
    [
      "screenshots",
      screenshots,
      "global-steel-screenshots.zip",
      [
        "/press/global-steel-command.png",
        "/press/global-steel-wasteland.png",
        "/press/global-steel-hall-guards.png",
        "/press/global-steel-stained-glass.png",
        "/press/global-steel-castle.png",
      ],
    ],
  ])("serves the %s as a zip a standard unzipper reads", async (_, route, filename, files) => {
    const response = await route();

    expect(response.headers.get("content-type")).toBe("application/zip");
    expect(response.headers.get("content-disposition")).toBe(`attachment; filename="${filename}"`);

    const entries = await unzip(response.clone());
    expect(Object.keys(entries)).toEqual(files.map((file) => path.posix.basename(file)));
    for (const file of files) {
      expect(entries[path.posix.basename(file)]).toEqual(await publicFile(file));
    }

    const body = await response.arrayBuffer();
    expect(response.headers.get("content-length")).toBe(String(body.byteLength));
  });
});
