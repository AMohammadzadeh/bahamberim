import { afterEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { createMailer } from "@/lib/smtp";
import { addPlace } from "@/lib/core/places";
import { worldWithList } from "@/lib/core/test-helpers";
import { POST } from "./route";

// Replace only infrastructure entry points; reminder logic and the isolated DB are real.
vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/smtp", () => ({ createMailer: vi.fn() }));

const request = (secret?: string) => new Request("http://localhost/api/cron/reminders", {
  method: "POST", headers: secret === undefined ? {} : { authorization: `Bearer ${secret}` },
});

afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

describe("reminder endpoint", () => {
  it("does no work when disabled or presented with missing/invalid credentials", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await POST(request("test-secret"))).status).toBe(404);
    vi.stubEnv("CRON_SECRET", "test-secret");
    expect((await POST(request())).status).toBe(401);
    expect((await POST(request("wrong"))).status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
    expect(createMailer).not.toHaveBeenCalled();
  });

  it("returns sent count after delivery and advances last_reminder_at only once", async () => {
    const w = await worldWithList();
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "Local test place" });
    vi.stubEnv("CRON_SECRET", "test-secret");
    vi.mocked(getDb).mockResolvedValue(w.db);
    vi.mocked(createMailer).mockReturnValue(w.mailer);
    const before = Date.now();
    expect(await (await POST(request("test-secret"))).json()).toEqual({ sent: 1 });
    const [first] = await w.db.select().from(users).where(eq(users.id, w.ali));
    expect(first.lastReminderAt?.getTime()).toBeGreaterThanOrEqual(before);
    expect(first.lastReminderAt?.getTime()).toBeLessThanOrEqual(Date.now());
    expect(await (await POST(request("test-secret"))).json()).toEqual({ sent: 0 });
    const [second] = await w.db.select().from(users).where(eq(users.id, w.ali));
    expect(second.lastReminderAt).toEqual(first.lastReminderAt);
  });

  it("does not report completed work or advance last_reminder_at when delivery fails", async () => {
    const w = await worldWithList();
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "Local test place" });
    vi.stubEnv("CRON_SECRET", "test-secret");
    vi.mocked(getDb).mockResolvedValue(w.db);
    vi.mocked(createMailer).mockReturnValue({ send: async () => { throw new Error("Mock delivery failure"); } });
    await expect(POST(request("test-secret"))).rejects.toThrow("Mock delivery failure");
    const [user] = await w.db.select().from(users).where(eq(users.id, w.ali));
    expect(user.lastReminderAt).toBeNull();
    vi.mocked(createMailer).mockReturnValue(w.mailer);
    expect(await (await POST(request("test-secret"))).json()).toEqual({ sent: 1 });
  });
});
