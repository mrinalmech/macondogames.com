import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearEdge, clearEdgeSoon, edgeWaitMs } from "./clear-edge";

const send = vi.hoisted(() => vi.fn());
const clientConfig = vi.hoisted(() => vi.fn());

vi.mock("@aws-sdk/client-cloudfront", () => ({
  CloudFrontClient: class {
    send = send;
    constructor(config: unknown) {
      clientConfig(config);
    }
  },
  CreateInvalidationCommand: class {
    constructor(readonly input: unknown) {}
  },
}));

type Sent = {
  DistributionId: string;
  InvalidationBatch: { CallerReference: string; Paths: { Quantity: number; Items: string[] } };
};

function sent(call = 0) {
  return (send.mock.calls[call][0] as { input: Sent }).input;
}

let error: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  send.mockReset().mockResolvedValue({});
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("CLOUDFRONT_DISTRIBUTION_ID", "E135PA0CHQMLKH");
  vi.stubEnv("CLOUDFRONT_ACCESS_KEY_ID", "cdn-key");
  vi.stubEnv("CLOUDFRONT_SECRET_ACCESS_KEY", "cdn-secret");
  error = vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("clearEdge", () => {
  // The container's AWS_* key is the SES one, which may only send mail. This
  // first call also creates the client, which later calls reuse.
  it("drops the cached pages from the site's distribution, with the CloudFront key", async () => {
    vi.stubEnv("AWS_ACCESS_KEY_ID", "ses-key");
    expect(await clearEdge()).toBe(true);

    expect(sent().DistributionId).toBe("E135PA0CHQMLKH");
    const { Quantity, Items } = sent().InvalidationBatch.Paths;
    expect(Items).toContain("/blog*");
    expect(Quantity).toBe(Items.length);
    expect(clientConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        credentials: { accessKeyId: "cdn-key", secretAccessKey: "cdn-secret" },
      }),
    );
    expect(error).not.toHaveBeenCalled();
  });

  // CloudFront takes a repeated reference as a retry and makes no new invalidation.
  it("gives each publish its own reference", async () => {
    await clearEdge();
    await clearEdge();
    expect(sent(0).InvalidationBatch.CallerReference).not.toBe(sent(1).InvalidationBatch.CallerReference);
  });

  it("leaves the edge alone in local dev, which has no key", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("CLOUDFRONT_ACCESS_KEY_ID", "");

    expect(await clearEdge()).toBe(false);
    expect(send).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it("says so on the live site when the distribution or key is missing", async () => {
    vi.stubEnv("CLOUDFRONT_DISTRIBUTION_ID", "");

    expect(await clearEdge()).toBe(false);
    expect(send).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledOnce();
  });

  it("logs, without throwing, when CloudFront refuses", async () => {
    send.mockRejectedValue(new Error("AccessDenied"));

    await expect(clearEdge()).resolves.toBe(false);
    expect(error).toHaveBeenCalledOnce();
  });
});

describe("clearEdgeSoon", () => {
  // Each approval in the Studio asks for a clear. A run of them costs one.
  it("clears once when the wait ends, however many changes join it", async () => {
    vi.useFakeTimers();
    try {
      clearEdgeSoon();
      await vi.advanceTimersByTimeAsync(edgeWaitMs / 2);
      clearEdgeSoon();
      clearEdgeSoon();
      expect(send).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(edgeWaitMs / 2);
      expect(send).toHaveBeenCalledOnce();

      await vi.advanceTimersByTimeAsync(edgeWaitMs * 2);
      expect(send).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  // A post published during the wait clears the edge at once, comments and all.
  it("gives way to a clear that cannot wait", async () => {
    vi.useFakeTimers();
    try {
      clearEdgeSoon();
      await clearEdge();
      await vi.advanceTimersByTimeAsync(edgeWaitMs * 2);
      expect(send).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
