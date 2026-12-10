import { connection } from "next/server";
import { Suspense } from "react";
import NotFound from "@/app/(site)/not-found";

export { metadata } from "@/app/(site)/not-found";

// This route's prerender is a fallback shell for paths it cannot know. With
// no hole in it, Next answers a missing URL with that prebuilt shell, empty,
// and the browser fetches the 404 in a second request. The empty hole makes
// Next render each missing URL on the server in one response, with its 404
// status. It sits here, not in (site)/not-found.tsx, because every route
// prerenders that boundary, and a hole there would keep every page from being
// fully static and cacheable at CloudFront.
async function RenderPerRequest() {
  await connection();
  return null;
}

export default function MissingNotFound() {
  return (
    <>
      <NotFound />
      <Suspense>
        <RenderPerRequest />
      </Suspense>
    </>
  );
}
