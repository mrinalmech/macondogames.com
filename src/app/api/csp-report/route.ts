// Browsers post Content Security Policy violations here, and each one is
// logged to the container's output (the Logs tab of the Lightsail container service). The Reporting API
// sends a batch as application/reports+json. Older browsers send one report
// as application/csp-report.

import { readBody } from "@/lib/guard/read-body";

const maxBody = 16 * 1024;
const maxReports = 20;

type Report = Record<string, unknown>;

function field(report: Report, ...keys: string[]) {
  for (const key of keys) {
    const value = report[key];
    if (typeof value === "string" || typeof value === "number") {
      // Anyone can post here, so a line break must not start a forged log line.
      return String(value).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").slice(0, 300);
    }
  }
  return "?";
}

function reportsIn(body: unknown): Report[] {
  if (Array.isArray(body)) {
    return body
      .filter((entry): entry is { type: unknown; body: Report } =>
        Boolean(entry && typeof entry === "object" && "body" in entry),
      )
      .filter((entry) => entry.type === "csp-violation")
      .map((entry) => entry.body);
  }
  if (body && typeof body === "object" && "csp-report" in body) {
    const report = (body as { "csp-report": unknown })["csp-report"];
    if (report && typeof report === "object") return [report as Report];
  }
  return [];
}

export async function POST(request: Request) {
  const text = await readBody(request, maxBody);
  if (text === null) return new Response(null, { status: 413 });

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }

  for (const report of reportsIn(body).slice(0, maxReports)) {
    const directive = field(report, "effectiveDirective", "effective-directive", "violated-directive");
    const blocked = field(report, "blockedURL", "blocked-uri");
    const page = field(report, "documentURL", "document-uri");
    console.warn(`CSP: ${directive} blocked ${blocked} on ${page}`);
  }

  return new Response(null, { status: 204 });
}
