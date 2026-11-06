import { headers } from "next/headers";
import { after } from "next/server";
import { expect, it, vi } from "vitest";
import { events } from "./db/schema";
import { getDb } from "./db";
import { newWorld } from "./core/test-helpers";
import { createList } from "./core/lists";
import { ensureInvite, getInvitePreview } from "./core/invites";
import { withProductEvents } from "./product-event-request";

vi.mock("next/headers", () => ({ headers: vi.fn(), cookies: vi.fn(() => ({ get: () => undefined })) }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./config", async (importOriginal) => {
  const original = await importOriginal<typeof import("./config")>();
  return { ...original, config: { ...original.config, productEvents: true } };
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
