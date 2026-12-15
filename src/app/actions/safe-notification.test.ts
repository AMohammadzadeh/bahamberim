import { afterEach, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { getCurrentUser } from "@/lib/session";
import { createMailer } from "@/lib/smtp";
import { acceptInvite, ensureInvite } from "@/lib/core/invites";
import { addPlace, listPlaces } from "@/lib/core/places";
import { worldWithList } from "@/lib/core/test-helpers";
import { withUser } from "./safe";

const jobs = vi.hoisted((): (() => Promise<void>)[] => []);
vi.mock("next/server", () => ({ after: (job: () => Promise<void>) => { jobs.push(job); } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/smtp", () => ({ createMailer: vi.fn() }));
vi.mock("@/lib/push-queue", () => ({ createPushQueue: () => undefined }));

afterEach(() => { jobs.length = 0; vi.restoreAllMocks(); });

it("withUser returns the saved result while notification mail remains blocked", async () => {
  const w = await worldWithList();
  const { token } = await ensureInvite(w.db, w.ali, w.listId);
  await acceptInvite(w.db, w.sara, token);
  const [user] = await w.db.select().from(users).where(eq(users.id, w.ali));
  vi.mocked(getCurrentUser).mockResolvedValue(user);
  vi.mocked(getDb).mockResolvedValue(w.db);
  const delivery = Promise.withResolvers<void>();
  const send = vi.fn(() => delivery.promise);
  vi.mocked(createMailer).mockReturnValue({ send });
  let returned = false;
  const action = withUser(({ db, user, mailer }) => addPlace(db, mailer, user.id, w.listId, { name: "کافه" }))
    .then(result => { returned = true; return result; });
  let draining: Promise<void>[] = [];
  try {
    await expect.poll(() => returned, { timeout: 2000, message: "save response must not wait for mail" }).toBe(true);
    expect(await action).toMatchObject({ ok: true, data: { name: "کافه" } });
    expect(jobs).toHaveLength(1);
    expect(send).not.toHaveBeenCalled();
    expect(await listPlaces(w.db, w.ali, w.listId)).toHaveLength(1);
    draining = jobs.map(job => job());
    await expect.poll(() => send.mock.calls.length).toBe(1);
    expect(returned).toBe(true);
  } finally {
    delivery.resolve();
    await Promise.all([action, ...draining]);
  }
});
