import { SanityLive } from "@/sanity/lib/live";

// Only the blog reads Sanity, so only the blog listens for new posts. On the
// other pages the connection was an open request that never finished.
export default function BlogLayout({ children }: LayoutProps<"/blog">) {
  return (
    <>
      {children}
      <SanityLive includeDrafts={false} />
    </>
  );
}
