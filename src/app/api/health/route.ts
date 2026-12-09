import { clientIp } from "@/lib/guard/client-ip";

// For the load balancer's health check. It answers as long as the server
// does, without touching Sanity, the feed, or any other outside service, so an
// outage there does not mark a healthy task as down and restart it.
export function GET(request: Request) {
  // TEMPORARY: checks which address clientIp picks behind CloudFront and
  // Lightsail's load balancer. Remove once the Lightsail logs show it.
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    console.log(
      "[client-ip-check]",
      JSON.stringify({
        forwarded,
        viewer: request.headers.get("cloudfront-viewer-address"),
        picked: clientIp(request.headers),
      }),
    );
  }
  return Response.json({ ok: true });
}
