import { createServer, type Server, type Socket } from "node:net";
import * as Sentry from "@sentry/nextjs";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DomainError } from "@/lib/core/errors";
import { sentryOptions } from "@/lib/sentry-options";
import { safe } from "./safe";

type Envelope = [unknown, [{ type: string }, unknown][]];

const GENERIC = "مشکلی پیش اومد. دوباره امتحان کن";
const fail = (error: unknown) => () => Promise.reject(error);

/** Starts the real SDK with the app's options, sending to a list instead of the network. */
function startWithFakeServer(dsn: string | undefined) {
  const sent: unknown[] = [];
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", dsn ?? "");
  Sentry.init({
    ...sentryOptions(),
    transport: () => ({
      send: async (envelope: Envelope) => {
        for (const [header, payload] of envelope[1]) if (header.type === "event") sent.push(payload);
        return { statusCode: 200 };
      },
      flush: async () => true,
    }),
  });
  return sent as Sentry.ErrorEvent[];
}

let logged: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  await Sentry.close(100);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("safe with a DSN", () => {
  const dsn = "http://key@127.0.0.1:9/1";

  it("reports an unexpected failure once, with a stack trace and no personal data, and returns the generic message", async () => {
    const sent = startWithFakeServer(dsn);
    const result = await safe(fail(new Error("could not mail sara@example.com")));
    await Sentry.flush(1000);

    expect(result).toEqual({ ok: false, error: GENERIC });
    expect(sent).toHaveLength(1);
    const [exception] = sent[0].exception!.values!;
    expect(exception.stacktrace?.frames?.length).toBeGreaterThan(0);
    expect(JSON.stringify(sent[0])).not.toContain("sara@example.com");
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it("does not report a DomainError and returns its message", async () => {
    const sent = startWithFakeServer(dsn);
    const result = await safe(fail(new DomainError("invalid", "نام رو بنویس")));
    await Sentry.flush(1000);

    expect(result).toEqual({ ok: false, error: "نام رو بنویس" });
    expect(sent).toHaveLength(0);
  });

  it("does not report a DomainError that reaches the SDK some other way", async () => {
    const sent = startWithFakeServer(dsn);
    Sentry.captureException(new DomainError("invalid", "نام رو بنویس"));
    await Sentry.flush(1000);

    expect(sent).toHaveLength(0);
  });

  it("leaves a success alone", async () => {
    const sent = startWithFakeServer(dsn);
    await expect(safe(async () => 7)).resolves.toEqual({ ok: true, data: 7 });
    await Sentry.flush(1000);

    expect(sent).toHaveLength(0);
  });

  it("sends only error events, not sessions or usage reports", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", dsn);
    const options = sentryOptions();
    expect(options.sendClientReports).toBe(false);
    expect(options).not.toHaveProperty("tracesSampleRate");
    const defaults = [{ name: "BrowserSession" }, { name: "ProcessSession" }, { name: "Dedupe" }];
    expect(options.integrations(defaults).map((integration) => integration.name)).toEqual(["Dedupe"]);
  });
});

describe("safe with no DSN", () => {
  it("sends nothing, keeps logging locally, and returns the generic message", async () => {
    const sent = startWithFakeServer(undefined);
    const result = await safe(fail(new Error("boom")));
    await Sentry.flush(100);

    expect(result).toEqual({ ok: false, error: GENERIC });
    expect(sent).toHaveLength(0);
    expect(logged).toHaveBeenCalledTimes(1);
  });
});

describe("safe with GlitchTip unreachable", () => {
  let server: Server;
  const sockets = new Set<Socket>();

  afterAll(async () => {
    for (const socket of sockets) socket.destroy();
    await new Promise((resolve) => server?.close(resolve));
  });

  it("returns the generic message without waiting for a server that never answers", async () => {
    server = createServer((socket) => {
      sockets.add(socket);
      socket.on("error", () => {});
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as { port: number };
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", `http://key@127.0.0.1:${port}/1`);
    Sentry.init(sentryOptions());

    const started = performance.now();
    const result = await safe(fail(new Error("boom")));
    const elapsed = performance.now() - started;

    expect(result).toEqual({ ok: false, error: GENERIC });
    expect(elapsed).toBeLessThan(100);
    // the SDK really was trying to send, so the timing above proves something
    await vi.waitFor(() => expect(sockets.size).toBeGreaterThan(0), { timeout: 5000 });
  });
});
