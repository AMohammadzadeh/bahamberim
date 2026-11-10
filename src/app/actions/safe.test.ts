import { createServer, type Server, type Socket } from "node:net";
import * as Sentry from "@sentry/nextjs";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DomainError } from "@/lib/core/errors";
import { sentryOptions } from "@/lib/sentry-options";
import { isWriteFence, safe } from "./safe";

type Envelope = [unknown, [{ type: string }, unknown][]];

const GENERIC = "مشکلی پیش اومد. دوباره امتحان کن";
const fail = (error: unknown) => () => Promise.reject(error);

let envelopes: string[] = [];

/** Starts the real SDK with the app's options, sending to a list instead of the network. */
function startWithFakeServer(dsn: string | undefined) {
  const sent: unknown[] = [];
  envelopes = [];
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", dsn ?? "");
  Sentry.init({
    ...sentryOptions(),
    transport: () => ({
      send: async (envelope: Envelope) => {
        envelopes.push(JSON.stringify(envelope));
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
  logged = vi.spyOn(console, "log").mockImplementation(() => {});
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

  it("answers a write refused by the database fence plainly and does not report it (#240 cutover)", async () => {
    const sent = startWithFakeServer(dsn);
    const readOnly = Object.assign(new Error("cannot execute INSERT in a read-only transaction"), { code: "25006" });
    const ended = Object.assign(new Error("terminating connection due to administrator command"), { code: "57P01" });
    for (const error of [readOnly, ended, new Error("Failed query", { cause: readOnly })]) {
      expect(isWriteFence(error)).toBe(true);
      expect(await safe(fail(error))).toEqual({ ok: false, error: "الان نمی‌شه چیزی ذخیره کرد. چند دقیقه دیگه دوباره امتحان کن." });
    }
    await Sentry.flush(1000);
    expect(sent).toHaveLength(0);
    // other database errors are still unexpected
    expect(isWriteFence(Object.assign(new Error("x"), { code: "23505" }))).toBe(false);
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

describe("what the real SDK sends", () => {
  async function capture(error: Error, extra?: Record<string, unknown>) {
    const sent = startWithFakeServer("http://key@127.0.0.1:9/1");
    Sentry.captureException(error, extra && { extra });
    await Sentry.flush(1000);
    return sent;
  }

  it.each([
    ["frames that are not a list", { frames: "not-an-array" }],
    ["frames holding null", { frames: [null] }],
  ])("still reports the error when extra data has a stacktrace with %s", async (_name, stacktrace) => {
    const sent = await capture(new Error("original failure"), { stacktrace });

    expect(sent).toHaveLength(1);
    expect(sent[0].exception?.values?.[0].value).toBe("original failure");
  });

  it("removes the whole of a quoted password with spaces", async () => {
    await capture(new Error('login failed password="blue tulip meadow"'));

    expect(envelopes).toHaveLength(1);
    expect(envelopes[0]).not.toMatch(/blue|tulip|meadow/);
  });

  it("removes an email nested under a name the SDK uses at the top level", async () => {
    await capture(new Error("boom"), { nested: { sdk: { note: "nested-person@example.invalid" } } });

    expect(envelopes).toHaveLength(1);
    expect(envelopes[0]).not.toContain("nested-person@example.invalid");
  });

  it("removes a sign-in code from a stack frame's url and keeps the position", async () => {
    const error = new Error("boom");
    error.stack = "Error: boom\n    at submit (https://example.invalid/fail.js?code=48213:12:8)";
    const sent = await capture(error);

    expect(envelopes).toHaveLength(1);
    expect(envelopes[0]).not.toContain("48213");
    expect(sent[0].exception?.values?.[0].stacktrace?.frames?.at(-1)).toMatchObject({ function: "submit", lineno: 12, colno: 8 });
  });

  it("keeps the event's identifiers valid in the envelope", async () => {
    // the shape of a real DSN key and of the commit hash the SDK picks up as the release, on CI and on some hosts
    const hash = "0123456789abcdef0123456789abcdef01234567";
    vi.stubEnv("SENTRY_RELEASE", hash);
    const sent = startWithFakeServer("http://0123456789abcdef0123456789abcdef@127.0.0.1:9/1");
    Sentry.captureException(new Error("boom"));
    await Sentry.flush(1000);

    expect(sent[0].release).toBe(hash);
    expect(envelopes[0]).toContain('"public_key":"0123456789abcdef0123456789abcdef"');
    expect(sent[0].event_id).toMatch(/^[0-9a-f]{32}$/);
    expect(sent[0].contexts?.trace?.trace_id).toMatch(/^[0-9a-f]{32}$/);
    expect(envelopes[0].split('"type":"event"')[0]).not.toContain("[Filtered]");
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
