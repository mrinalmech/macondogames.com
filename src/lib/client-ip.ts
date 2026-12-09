// The visitor's address, for the chat's rate limit and reCAPTCHA's remoteip.
//
// A visitor can send any X-Forwarded-For they like. CloudFront keeps what
// they sent and appends the address it saw, and the load balancer appends
// CloudFront's. So the first entry is whatever the visitor wrote, and the
// real one is second from the end. CloudFront-Viewer-Address, when the
// origin request policy forwards it, is set by CloudFront alone.

function viewerAddress(value: string) {
  // "203.0.113.7:46532" or "2001:db8::1:46532": the port follows the last colon.
  const end = value.lastIndexOf(":");
  return (end > 0 ? value.slice(0, end) : value).trim();
}

export function clientIp(headers: Headers) {
  const viewer = headers.get("cloudfront-viewer-address");
  if (viewer) return viewerAddress(viewer);

  const hops = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((hop) => hop.trim())
    .filter(Boolean);
  // One hop is a request with no proxy in front (local, or the e2e server),
  // where Next fills the header from the socket.
  return (hops.length >= 2 ? hops.at(-2) : hops.at(-1)) ?? "";
}
