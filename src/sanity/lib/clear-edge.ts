import "server-only";
import { CloudFrontClient, CreateInvalidationCommand } from "@aws-sdk/client-cloudfront";
import edgePaths from "./edge-paths.json";

// CloudFront keeps each page until its s-maxage, which runs to New Year, so
// a publish has to tell it to drop them. It clears the pages only, by the
// addresses in edge-paths.json, and keeps the pictures and scripts under
// /_next: their addresses change with their content, and a resized picture
// dropped from the edge is resized again by the small origin, slowly enough
// that a page waiting on several can time out. A deploy clears the same
// pages, and the public files besides (deploy.yml).
//
// Lightsail containers cannot take an IAM role, so the live site gets a key
// that may only create invalidations on this distribution. It has names of
// its own because AWS_ACCESS_KEY_ID is the SES key, which may only send mail.
// Without them (local dev) a publish leaves the edge alone: the live site
// clears it when local dev's publish reaches /api/revalidate.
//
// A comment approved, trashed, or replied to shows only on the blog, so it
// clears edgePaths.comments: one wildcard, where a publish clears eight.
// AWS's free 1,000 paths a month then cover about as many approvals, and
// each clears at once.

let client: CloudFrontClient | undefined;

export type EdgeScope = "pages" | "comments";

function settings() {
  const distributionId = process.env.CLOUDFRONT_DISTRIBUTION_ID;
  const accessKeyId = process.env.CLOUDFRONT_ACCESS_KEY_ID;
  const secretAccessKey = process.env.CLOUDFRONT_SECRET_ACCESS_KEY;
  if (!distributionId || !accessKeyId || !secretAccessKey) return undefined;
  return { distributionId, accessKeyId, secretAccessKey };
}

// Never throws: the publish has already cleared this server's cache, and a
// failure here only leaves the edge serving the older pages.
export async function clearEdge(scope: EdgeScope = "pages") {
  const paths = edgePaths[scope];
  const config = settings();
  if (!config) {
    if (process.env.NODE_ENV === "production") {
      console.error("CloudFront: no distribution or key is set, so cached pages were not cleared.");
    }
    return false;
  }

  // CloudFront's API lives in us-east-1 whatever the distribution serves.
  client ??= new CloudFrontClient({
    region: "us-east-1",
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });

  try {
    await client.send(
      new CreateInvalidationCommand({
        DistributionId: config.distributionId,
        InvalidationBatch: {
          // Unique per request, so CloudFront never treats two as a retry.
          CallerReference: `publish-${Date.now()}-${crypto.randomUUID()}`,
          Paths: { Quantity: paths.length, Items: paths },
        },
      }),
    );
    return true;
  } catch (error) {
    console.error("CloudFront: cached pages were not cleared.", error);
    return false;
  }
}
