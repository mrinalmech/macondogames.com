import { loadPostComments, loadPostPaths } from "@/sanity/lib/posts";

// A post's approved comments, which an open post asks for every minute to
// show new ones without a reload (blog/live-comments). It is prerendered and
// cached with the post, under /blog*, so a comment's change clears both from
// the edge at once, and CloudFront answers the asking in between.

export async function generateStaticParams() {
  const posts = await loadPostPaths();
  return posts.map(({ slug }) => ({ slug }));
}

export async function GET(_request: Request, { params }: RouteContext<"/blog/[slug]/comments.json">) {
  const { slug } = await params;
  const comments = await loadPostComments(slug);
  if (comments === null) return Response.json({ error: "No such post." }, { status: 404 });
  return Response.json({ comments });
}
