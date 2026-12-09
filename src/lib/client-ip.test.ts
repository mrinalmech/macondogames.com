import { describe, expect, it } from "vitest";
import { clientIp } from "./client-ip";

function ip(headers: Record<string, string>) {
  return clientIp(new Headers(headers));
}

describe("clientIp", () => {
  it("takes the address CloudFront saw, not one the visitor wrote", () => {
    // Visitor's own header, then CloudFront's viewer, then the load balancer's hop.
    expect(ip({ "x-forwarded-for": "1.2.3.4, 203.0.113.7, 130.176.0.1" })).toBe("203.0.113.7");
  });

  it("is the viewer when nobody forged the header", () => {
    expect(ip({ "x-forwarded-for": "203.0.113.7, 130.176.0.1" })).toBe("203.0.113.7");
  });

  it("prefers CloudFront-Viewer-Address over X-Forwarded-For", () => {
    const headers = { "x-forwarded-for": "1.2.3.4, 5.6.7.8, 9.9.9.9" };
    expect(ip({ ...headers, "cloudfront-viewer-address": "203.0.113.7:46532" })).toBe("203.0.113.7");
    expect(ip({ ...headers, "cloudfront-viewer-address": "2001:db8::1:46532" })).toBe("2001:db8::1");
  });

  it("uses the lone hop when there is no proxy", () => {
    expect(ip({ "x-forwarded-for": "127.0.0.1" })).toBe("127.0.0.1");
  });

  it("is empty with no address at all", () => {
    expect(ip({})).toBe("");
  });
});
