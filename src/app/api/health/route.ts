// For the load balancer's health check. It answers as long as the server
// does, without touching Sanity, the feed, or any other outside service, so an
// outage there does not mark a healthy task as down and restart it.
export function GET() {
  return Response.json({ ok: true });
}
