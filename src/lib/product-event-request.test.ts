import { POST } from "../app/api/product-events/interaction/route";
import { config } from "./config";
import { getCurrentUser } from "./session";
import { headers } from "next/headers";
import { after } from "next/server";
import { expect, it, vi } from "vitest";
import { events } from "./db/schema";
import { getDb } from "./db";
import { newWorld } from "./core/test-helpers";
import { createList } from "./core/lists";
import { ensureInvite, getInvitePreview } from "./core/invites";
import { withProductEvents } from "./product-event-request";

const collection = vi.hoisted(() => ({ enabled: true }));
vi.mock("./session", () => ({ getCurrentUser: vi.fn() }));
vi.mock("next/headers", () => ({ headers: vi.fn(), cookies: vi.fn(() => ({ get: () => undefined })) }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./config", async (importOriginal) => {
  const original = await importOriginal<typeof import("./config")>();
  return { ...original, config: { ...original.config, get productEvents() { return collection.enabled; } } };
});

it("serves WhatsApp previews without an invite_opened row, but records a human preview", async () => {
  const w = await newWorld();
  const listId = await createList(w.db, w.ali, { name: "Shared list" });
  const link = await ensureInvite(w.db, w.ali, listId);
  const jobs: (() => unknown)[] = [];
  vi.mocked(getDb).mockResolvedValue(w.db);
  vi.mocked(after).mockImplementation((job) => { if (typeof job === "function") jobs.push(job); });
  vi.mocked(headers).mockResolvedValue(new Headers({ "user-agent": "WhatsApp/2.24.7.81 A" }));
  expect(await withProductEvents(() => getInvitePreview(w.db, link.token))).toMatchObject({ status: "valid", listName: "Shared list" });
  for (const job of jobs.splice(0)) await job();
  expect(await w.db.select().from(events)).toEqual([]);
  vi.mocked(headers).mockResolvedValue(new Headers({ "user-agent": "Mozilla/5.0" }));
  expect(await withProductEvents(() => getInvitePreview(w.db, link.token))).toMatchObject({ status: "valid", listName: "Shared list" });
  for (const job of jobs.splice(0)) await job();
  expect(await w.db.select().from(events)).toMatchObject([{ type: "invite_opened", listId }]);
});

it("rejects foreign, disabled and prefetched interactions before session access", async () => {
  const request = (origin: string, purpose = "") => new Request(config.appUrl, {
    method: "POST", headers: { origin, purpose, "content-type": "application/json" }, body: "{}",
  });
  const origin = new URL(config.appUrl).origin;
  await POST(request("https://foreign.invalid"));
  await POST(request(origin, "prefetch"));
  try {
    collection.enabled = false;
    await POST(request(origin));
  } finally {
    collection.enabled = true;
  }
  expect(getCurrentUser).not.toHaveBeenCalled();
  vi.mocked(getCurrentUser).mockResolvedValue(null);
  await POST(request(origin));
  expect(getCurrentUser).toHaveBeenCalledOnce();
});
