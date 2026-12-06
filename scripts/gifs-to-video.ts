// Replaces every animated picture in the blog's posts (a GIF, or an animated
// WebP) with a Video block, and every image pair of them with a Video pair.
// Each clip is an MP4 flattened onto white, as the GIFs are painted on the
// site, with its first frame as the poster. The description is the picture's
// alt text and the caption carries over. The old files stay in the media
// library.
//
// It runs with the CLI's signed-in user, so it needs no token:
//
//   npx sanity login
//   npx sanity exec scripts/gifs-to-video.ts --with-user-token
//   npx sanity exec scripts/gifs-to-video.ts --with-user-token -- --write
//
// Without --write it converts everything locally and prints what it would
// change, then stops. FFMPEG names the ffmpeg binary when it is not on PATH.
//
// The live site caches posts until a Studio publish clears them, and a
// change from here is not a publish. With REVALIDATE_SECRET set, as in
// .env.local, a write clears the live site's copy itself.
import { execFile } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { getCliClient } from "sanity/cli";

const run = promisify(execFile);
const write = process.argv.includes("--write");
const ffmpeg = process.env.FFMPEG ?? "ffmpeg";
const client = getCliClient({ apiVersion: "2026-11-12" });

type Asset = {
  _id: string;
  url: string;
  mimeType: string;
  size: number;
  originalFilename: string | null;
};

type Picture = { alt: string | null; asset: Asset | null };

type Block = {
  _type: string;
  _key: string;
  alt?: string | null;
  caption?: string | null;
  asset?: Asset | null;
  left?: Picture | null;
  right?: Picture | null;
};

type Post = { _id: string; _rev: string; title: string; body: Block[] | null };

const asset = `asset->{ _id, url, mimeType, size, originalFilename }`;
const postsQuery = `*[_type == "post" && !(_id in path("drafts.**"))]{
  _id, _rev, title,
  body[]{
    _type, _key, alt, caption,
    _type == "image" => { ${asset} },
    _type == "imagePair" => { left{ alt, ${asset} }, right{ alt, ${asset} } }
  }
}`;

// White is flagged as the transparent colour in these GIFs, and the site
// paints them on white. An MP4 has no transparency, so the frames are laid on
// white. H.264 needs even dimensions.
const flatten =
  "split[a][b];[a]drawbox=c=white:t=fill[bg];[bg][b]overlay=format=auto,scale=trunc(iw/2)*2:trunc(ih/2)*2";

const work = await mkdtemp(path.join(tmpdir(), "gifs-to-video-"));

async function download(file: Asset) {
  // Without WebP in Accept, the CDN answers an animated WebP with a still PNG.
  const response = await fetch(file.url, { headers: { Accept: "image/webp,image/gif,*/*" } });
  if (!response.ok) throw new Error(`${file.url}: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const source = path.join(work, path.basename(new URL(file.url).pathname));
  await writeFile(source, bytes);
  return source;
}

async function animated(file: Asset | null | undefined, source: string) {
  if (!file) return false;
  if (file.mimeType === "image/gif") return true;
  if (file.mimeType !== "image/webp") return false;
  // An animated WebP carries an ANIM chunk near the start.
  return (await readFile(source)).subarray(0, 64).includes("ANIM");
}

async function convert(source: string) {
  const base = source.replace(/\.[^.]+$/, "");
  const clip = `${base}.mp4`;
  const poster = `${base}-poster.png`;
  await run(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", source,
    "-vf", `${flatten},format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "23",
    "-movflags", "+faststart", "-an", clip]);
  await run(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", source,
    "-vf", flatten, "-frames:v", "1", poster]);
  return { clip, poster, bytes: (await stat(clip)).size };
}

type Converted = Awaited<ReturnType<typeof convert>> & { file: Asset; description: string | null };

async function prepare(picture: { alt: string | null; asset: Asset | null | undefined }) {
  if (!picture.asset) return null;
  const source = await download(picture.asset);
  if (!(await animated(picture.asset, source))) return null;
  return { ...(await convert(source)), file: picture.asset, description: picture.alt };
}

async function upload(converted: Converted) {
  const name = (converted.file.originalFilename ?? path.basename(converted.clip)).replace(/\.[^.]+$/, "");
  const clip = await client.assets.upload("file", createReadStream(converted.clip), {
    filename: `${name}.mp4`,
    contentType: "video/mp4",
  });
  const poster = await client.assets.upload("image", createReadStream(converted.poster), {
    filename: `${name}-poster.png`,
  });
  return {
    file: { _type: "file", asset: { _type: "reference", _ref: clip._id } },
    poster: { _type: "image", asset: { _type: "reference", _ref: poster._id } },
    description: converted.description,
  };
}

const kb = (bytes: number) => `${Math.round(bytes / 1024).toLocaleString("en")} KB`;
let before = 0;
let after = 0;

for (const post of (await client.fetch<Post[]>(postsQuery)) ?? []) {
  const replacements: { key: string; block: () => Promise<Record<string, unknown>> }[] = [];

  for (const block of post.body ?? []) {
    if (block._type === "image") {
      const clip = await prepare({ alt: block.alt ?? null, asset: block.asset });
      if (!clip) continue;
      before += clip.file.size;
      after += clip.bytes;
      console.log(`${post.title} [${block._key}] image -> video  ${kb(clip.file.size)} -> ${kb(clip.bytes)}  "${clip.description ?? ""}"`);
      replacements.push({
        key: block._key,
        block: async () => ({ _type: "video", _key: block._key, caption: block.caption ?? null, ...(await upload(clip)) }),
      });
    }

    if (block._type === "imagePair") {
      const left = block.left ? await prepare(block.left) : null;
      const right = block.right ? await prepare(block.right) : null;
      if (!left && !right) continue;
      if (!left || !right) {
        console.log(`${post.title} [${block._key}] skipped: only one side of the pair is animated`);
        continue;
      }
      before += left.file.size + right.file.size;
      after += left.bytes + right.bytes;
      console.log(`${post.title} [${block._key}] imagePair -> videoPair  ${kb(left.file.size + right.file.size)} -> ${kb(left.bytes + right.bytes)}`);
      replacements.push({
        key: block._key,
        block: async () => ({
          _type: "videoPair",
          _key: block._key,
          caption: block.caption ?? null,
          left: await upload(left),
          right: await upload(right),
        }),
      });
    }
  }

  if (replacements.length === 0 || !write) continue;

  // One transaction per post, against the revision that was read. A patch
  // holds a single insert, so each block gets its own patch.
  const transaction = client.transaction();
  for (const [index, { key, block }] of replacements.entries()) {
    const replacement = await block();
    transaction.patch(post._id, (patch) => {
      const replace = patch.insert("replace", `body[_key == "${key}"]`, [replacement]);
      return index === 0 ? replace.ifRevisionId(post._rev) : replace;
    });
  }
  await transaction.commit();
  console.log(`${post.title}: replaced ${replacements.length} block(s)`);
}

if (write && after > 0) {
  const secret = process.env.REVALIDATE_SECRET;
  const response = secret
    ? await fetch("https://macondogames.com/api/revalidate", {
        method: "POST",
        headers: { "x-revalidate-secret": secret },
      })
    : null;
  console.log(
    response?.ok
      ? "Cleared the live site's cached posts."
      : "The live site still has the old posts cached. Publish from the Studio, or rerun with REVALIDATE_SECRET set.",
  );
}

console.log(`\nTotal ${kb(before)} -> ${kb(after)}${write ? "" : "  (dry run: nothing uploaded or changed)"}`);
console.log(`Converted files are in ${work}`);
