import { createDecipheriv, createECDH, createHmac, createPublicKey, randomBytes, verify } from "node:crypto";
import { EventEmitter } from "node:events";
import https from "node:https";
import webpush from "web-push";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "./config";
import { SUPPORT_EMAIL } from "./core/login-email";
import { createPushSender, vapidSubject, worthRetrying } from "./push-sender";

/**
 * Checks what our server puts on the wire for a phone notification, without a phone or the network:
 * the request web-push would send to the push service is caught in memory, then read back the way a
 * browser would. The decryption below is written from RFC 8291 (not taken from web-push), so a wrong
 * key, encoding or header shows up here instead of as a notification that silently never arrives.
 */

const b64url = (b: Buffer) => b.toString("base64url");
const hmac = (key: Buffer, data: Buffer) => createHmac("sha256", key).update(data).digest();

/** A browser's side of a subscription: the key pair and auth secret it would hand to the page. */
function browserKeys() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return { ecdh, auth: randomBytes(16) };
}

/** A subscription as the server stores it, for a fresh browser key pair. */
function subscriptionFor(endpoint: string) {
  const { ecdh, auth } = browserKeys();
  return { ecdh, auth, sub: { endpoint, p256dh: b64url(ecdh.getPublicKey()), auth: b64url(auth) } };
}

/** RFC 8291 / RFC 8188 (aes128gcm, one record): what the browser does with the request body. */
function decrypt(body: Buffer, ecdh: ReturnType<typeof createECDH>, auth: Buffer): string {
  const salt = body.subarray(0, 16);
  const idlen = body[20];
  const serverPublic = body.subarray(21, 21 + idlen);
  const record = body.subarray(21 + idlen);

  const ikm = hmac(
    hmac(auth, ecdh.computeSecret(serverPublic)),
    Buffer.concat([Buffer.from("WebPush: info\0"), ecdh.getPublicKey(), serverPublic, Buffer.from([1])]),
  );
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01")).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01")).subarray(0, 12);

  const decipher = createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(record.subarray(record.length - 16));
  const padded = Buffer.concat([decipher.update(record.subarray(0, record.length - 16)), decipher.final()]);
  // the last record ends with a 0x02 delimiter, then optional zero padding
  let end = padded.length - 1;
  while (end >= 0 && padded[end] === 0) end--;
  expect(padded[end]).toBe(2);
  return padded.subarray(0, end).toString("utf8");
}

/** Reads `Authorization: vapid t=<jwt>, k=<key>` and checks the token is signed by that key. */
function readVapid(header: string) {
  const match = /^vapid t=([^,]+), k=(.+)$/.exec(header);
  expect(match, `unexpected Authorization header: ${header}`).not.toBeNull();
  const [, jwt, key] = match!;
  const [head, claims, signature] = jwt.split(".");
  const raw = Buffer.from(key, "base64url");
  const publicKey = createPublicKey({
    key: { kty: "EC", crv: "P-256", x: b64url(raw.subarray(1, 33)), y: b64url(raw.subarray(33, 65)) },
    format: "jwk",
  });
  const signed = verify("sha256", Buffer.from(`${head}.${claims}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"));
  return {
    key,
    signed,
    header: JSON.parse(Buffer.from(head, "base64url").toString()),
    claims: JSON.parse(Buffer.from(claims, "base64url").toString()) as { aud: string; exp: number; sub: string },
  };
}

interface Caught {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: Buffer;
}

/**
 * Replaces https.request (which web-push uses) with a push service that records each request and
 * gives the answers in order (the last one repeats); "unreachable" fails the connection and "silent"
 * never answers, so web-push's own timeout fires.
 */
function fakePushService(...answers: (number | "unreachable" | "silent")[]) {
  const caught: Caught[] = [];
  vi.spyOn(https, "request").mockImplementation(((options: https.RequestOptions, onResponse: (res: EventEmitter & { statusCode: number }) => void) => {
    const answer = answers[Math.min(caught.length, answers.length - 1)];
    const chunks: Buffer[] = [];
    const req = Object.assign(new EventEmitter(), {
      write: (chunk: Buffer) => chunks.push(Buffer.from(chunk)),
      end: () => {
        caught.push({
          url: `https://${options.hostname}${options.path}`,
          method: String(options.method),
          headers: Object.fromEntries(Object.entries(options.headers ?? {}).map(([k, v]) => [k.toLowerCase(), String(v)])),
          body: Buffer.concat(chunks),
        });
        if (answer === "unreachable") {
          queueMicrotask(() => req.emit("error", new Error("connect ETIMEDOUT")));
          return;
        }
        if (answer === "silent") {
          queueMicrotask(() => req.emit("timeout"));
          return;
        }
        const res = Object.assign(new EventEmitter(), { statusCode: answer, headers: {} });
        onResponse(res);
        queueMicrotask(() => {
          res.emit("data", Buffer.from(""));
          res.emit("end");
        });
      },
      setTimeout: () => req,
      destroy: (error?: Error) => {
        if (error) req.emit("error", error);
      },
    });
    return req;
  }) as unknown as typeof https.request);
  return caught;
}

describe("the real push sender (web-push), checked without a phone", () => {
  const vapid = webpush.generateVAPIDKeys();

  beforeEach(() => {
    vi.stubEnv("VAPID_PUBLIC_KEY", vapid.publicKey);
    vi.stubEnv("VAPID_PRIVATE_KEY", vapid.privateKey);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("sends a message the phone can decrypt, signed with our VAPID key, to the subscription's address", async () => {
    const caught = fakePushService(201);
    const endpoint = "https://fcm.googleapis.com/fcm/send/abc123";
    const { ecdh, auth, sub } = subscriptionFor(endpoint);
    const message = { title: "سارا یه جا اضافه کرد", body: "کافه لمیز به «آخر هفته» اضافه شد", url: "/l/123" };

    const result = await createPushSender().send(sub, message);

    expect(result).toEqual({ statusCode: 201 });
    expect(caught).toHaveLength(1);
    const [req] = caught;
    expect(req.method).toBe("POST");
    expect(req.url).toBe(endpoint);
    expect(req.headers["content-encoding"]).toBe("aes128gcm");
    // kept for a day, so a phone cut off from Google for hours still gets it; high priority gets past Android's idle mode
    expect(req.headers["ttl"]).toBe(String(24 * 60 * 60));
    expect(req.headers["urgency"]).toBe("high");

    expect(JSON.parse(decrypt(req.body, ecdh, auth))).toEqual(message);

    const token = readVapid(req.headers["authorization"]);
    expect(token.signed).toBe(true);
    expect(token.header).toEqual({ typ: "JWT", alg: "ES256" });
    expect(token.key).toBe(vapid.publicKey);
    // the push service rejects a token for another origin, or one valid for more than 24 hours
    expect(token.claims.aud).toBe("https://fcm.googleapis.com");
    // a stack on http://localhost (as here, unless APP_URL says otherwise) gets the support address
    expect(token.claims.sub).toBe(vapidSubject(config.appUrl));
    const now = Math.floor(Date.now() / 1000);
    expect(token.claims.exp).toBeGreaterThan(now);
    expect(token.claims.exp).toBeLessThanOrEqual(now + 24 * 60 * 60);
  });

  it("signs for Apple's push service when the subscription is an iPhone's", async () => {
    const caught = fakePushService(201);
    await createPushSender().send(subscriptionFor("https://web.push.apple.com/QGx2").sub, { title: "t", body: "b", url: "/" });
    expect(readVapid(caught[0].headers["authorization"]).claims.aud).toBe("https://web.push.apple.com");
  });

  it("hands a gone subscription's status to the caller, so it can be forgotten", async () => {
    fakePushService(410);
    const sending = createPushSender().send(subscriptionFor("https://fcm.googleapis.com/fcm/send/gone").sub, { title: "t", body: "b", url: "/" });
    await expect(sending).rejects.toMatchObject({ statusCode: 410 });
  });

  describe("when the push service cannot be reached or fails", () => {
    const noWait = { retryDelaysMs: [0, 0] };
    const sub = () => subscriptionFor("https://fcm.googleapis.com/fcm/send/flaky").sub;
    const message = { title: "t", body: "b", url: "/" };
    beforeEach(() => vi.spyOn(console, "log").mockImplementation(() => {}));

    it("tries again and succeeds when the connection comes back", async () => {
      const caught = fakePushService("unreachable", 503, 201);
      await expect(createPushSender(noWait).send(sub(), message)).resolves.toEqual({ statusCode: 201 });
      expect(caught).toHaveLength(3);
      // the log names the leg that failed, without the message
      const records = vi.mocked(console.log).mock.calls.map(([line]) => JSON.parse(String(line)));
      expect(records).toMatchObject([
        { level: "info", message: "push retry", fields: { service: "fcm.googleapis.com", attempt: 2, statusCode: null } },
        { level: "info", message: "push retry", fields: { service: "fcm.googleapis.com", attempt: 3, statusCode: 503 } },
      ]);
      expect(JSON.stringify(records)).not.toMatch(/flaky|p256dh|auth|"title"|"body"/);
    });

    it("tries again when the push service does not answer in time", async () => {
      const caught = fakePushService("silent", 201);
      await expect(createPushSender(noWait).send(sub(), message)).resolves.toEqual({ statusCode: 201 });
      expect(caught).toHaveLength(2);
    });

    it("does not retry or log as a network problem a message that cannot be built, such as one with a broken key", async () => {
      const caught = fakePushService(201);
      const broken = { ...sub(), p256dh: "not-a-key" };
      await expect(createPushSender(noWait).send(broken, message)).rejects.toThrow();
      expect(caught).toHaveLength(0);
      expect(console.log).not.toHaveBeenCalled();
    });

    it("gives up after three tries and hands the last failure to the caller", async () => {
      const caught = fakePushService(429);
      await expect(createPushSender(noWait).send(sub(), message)).rejects.toMatchObject({ statusCode: 429 });
      expect(caught).toHaveLength(3);
    });

    it("does not retry an answer that would be the same next time, such as a gone subscription", async () => {
      const caught = fakePushService(410);
      await expect(createPushSender(noWait).send(sub(), message)).rejects.toMatchObject({ statusCode: 410 });
      expect(caught).toHaveLength(1);
    });

    it("retries only no answer, 429 and 5xx", () => {
      expect(worthRetrying(new Error("socket hang up"))).toBe(true);
      for (const statusCode of [429, 500, 502, 503]) expect(worthRetrying({ statusCode })).toBe(true);
      for (const statusCode of [400, 401, 403, 404, 410, 413]) expect(worthRetrying({ statusCode })).toBe(false);
      // a thrown value without a numeric status is treated as no answer, never read as a number
      for (const thrown of [null, undefined, "offline", { statusCode: "410" }]) expect(worthRetrying(thrown)).toBe(true);
    });
  });

  it("names the site as the contact only when it is public https, which is all web-push and Apple accept", () => {
    expect(vapidSubject("https://baham-berim.ir")).toBe("https://baham-berim.ir");
    expect(vapidSubject("https://baham-berim.ir/")).toBe("https://baham-berim.ir");
    for (const local of [
      "http://localhost:3100",
      "https://localhost:3100",
      "https://app.localhost",
      "http://192.168.1.5:3100",
      "https://192.168.1.5",
      "https://127.0.0.1",
      "https://[::1]",
      "https://staging",
      "not a url",
    ]) {
      expect(vapidSubject(local)).toBe(`mailto:${SUPPORT_EMAIL}`);
    }
  });
});
