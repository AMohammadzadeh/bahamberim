import webpush from "web-push";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "./db/types";

// after() runs once the response is sent; here the test runs the queued work by hand
const later: (() => Promise<void>)[] = [];
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => void later.push(task) }));
const sendPushToUser = vi.fn();
vi.mock("./core/push", () => ({ sendPushToUser: (...args: unknown[]) => sendPushToUser(...args) }));

const { createPushQueue } = await import("./push-queue");
const db = {} as Db;
const message = { title: "t", body: "b", url: "/" };

describe("the push queue", () => {
  beforeEach(() => {
    later.length = 0;
    sendPushToUser.mockReset();
    const vapid = webpush.generateVAPIDKeys();
    vi.stubEnv("VAPID_PUBLIC_KEY", vapid.publicKey);
    vi.stubEnv("VAPID_PRIVATE_KEY", vapid.privateKey);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("does not exist without VAPID keys, so nothing is queued", () => {
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    expect(createPushQueue(db)).toBeUndefined();
  });

  it("sends nothing until the response is done", () => {
    createPushQueue(db)!.toUser("u1", message);
    expect(sendPushToUser).not.toHaveBeenCalled();
    expect(later).toHaveLength(1);
  });

  it("keeps a broken send in the log, never thrown", async () => {
    const error = vi.spyOn(console, "log").mockImplementation(() => {});
    sendPushToUser.mockRejectedValue(new TypeError("database gone"));
    createPushQueue(db)!.toUser("u1", message);
    await expect(later[0]()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(error.mock.calls[0][0]))).toMatchObject({ level: "error", message: "push failed", fields: { error: "TypeError" } });
  });

  it("keeps a non-Error rejection from breaking the deferred task", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    sendPushToUser.mockRejectedValue(null);
    createPushQueue(db)!.toUser("u1", message);
    await expect(later[0]()).resolves.toBeUndefined();
  });
  it("logs each push service's answer, and nothing for a person with no phone", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    sendPushToUser.mockResolvedValueOnce([{ service: "fcm.googleapis.com", ok: true, statusCode: 201 }]).mockResolvedValueOnce([]);
    const queue = createPushQueue(db)!;
    queue.toUser("u1", message);
    queue.toUser("u2", message);
    for (const task of later) await task();
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(log.mock.calls[0][0]))).toMatchObject({ level: "info", message: "push delivery", fields: { services: [{ service: "fcm.googleapis.com", ok: true, statusCode: 201 }] } });
  });
});
