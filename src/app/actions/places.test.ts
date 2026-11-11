import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSession, getSessionUser } from "@/lib/core/auth";
import { acceptInvite, ensureInvite } from "@/lib/core/invites";
import { addPlace, deletePlace } from "@/lib/core/places";
import { type TestWorld, worldWithList } from "@/lib/core/test-helpers";
import { markVisited } from "@/lib/core/visits";
import { getWantState } from "@/lib/core/wants";
import { getDb } from "@/lib/db";
import { emails, places, visits, wantIntents, wants } from "@/lib/db/schema";
import { getCurrentUser } from "@/lib/session";
import { createMailer } from "@/lib/smtp";
import { WRITE_PROTOCOL } from "@/lib/write-protocol";
import {
  addPlaceAction,
  deletePlaceAction,
  editPlaceAction,
  editVisitAction,
  markVisitedAction,
  removeVisitAction,
  reopenPlaceAction,
  restorePlaceAction,
  setLocationAction,
} from "./places";
import { setWantAction } from "./wants";

// Only infrastructure entry points are replaced; actions, core rules and the isolated database are real.
vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/smtp", () => ({ createMailer: vi.fn() }));
vi.mock("@/lib/push-queue", () => ({ createPushQueue: () => undefined }));
vi.mock("@/lib/search-provider", () => ({ getPlaceSearch: () => ({ reverse: async () => ({ label: "خیابان آزمایشی", city: "تهران" }) }) }));

const STALE = "این صفحه قدیمیه. صفحه رو تازه کن و دوباره امتحان کن.";

let w: TestWorld & { listId: string };
let fixture: { open: string; done: string; deleted: string; visit: string };

/** Every table a place, visit or want action could touch, as plain rows. */
async function snapshot() {
  return {
    places: await w.db.select().from(places).orderBy(places.id),
    visits: await w.db.select().from(visits).orderBy(visits.id),
    wants: await w.db.select().from(wants).orderBy(wants.placeId, wants.userId),
    intents: await w.db.select().from(wantIntents).orderBy(wantIntents.placeId, wantIntents.userId),
    emails: (await w.db.select().from(emails)).length,
  };
}

beforeEach(async () => {
  w = await worldWithList();
  const { token } = await ensureInvite(w.db, w.ali, w.listId);
  await acceptInvite(w.db, w.sara, token);
  const open = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "باز" });
  const done = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "رفته" });
  const visit = await markVisited(w.db, w.ali, done.id, { visitedOn: "2026-11-01" });
  const deleted = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "حذف‌شده" });
  await deletePlace(w.db, w.ali, deleted.id);
  await w.db.execute(sql`select * from activate_member_wants()`);
  fixture = { open: open.id, done: done.id, deleted: deleted.id, visit };
  vi.mocked(getDb).mockResolvedValue(w.db);
  vi.mocked(createMailer).mockReturnValue(w.mailer as ReturnType<typeof createMailer>);
  vi.mocked(getCurrentUser).mockResolvedValue(await getSessionUser(w.db, await createSession(w.db, w.ali)));
});

afterEach(() => vi.clearAllMocks());

describe("a page opened before #240 cannot write (WRITE_PROTOCOL)", () => {
  const calls = (protocol?: number) => ({
    addPlace: () => addPlaceAction(w.listId, { name: "از صفحهٔ قدیمی", priority: "high" } as never, protocol),
    editPlace: async () => {
      const [row] = await w.db.select().from(places).where(sql`${places.id} = ${fixture.open}`);
      return editPlaceAction(fixture.open, { ...row, name: "عوض‌شده", priority: "high" } as never, row as never, protocol);
    },
    deletePlace: () => deletePlaceAction(fixture.open, protocol),
    restorePlace: () => restorePlaceAction(fixture.deleted, protocol),
    setLocation: () => setLocationAction(fixture.open, 35.7, 51.4, protocol, { lat: null, lng: null, address: null, city: null }),
    markVisited: () => markVisitedAction(fixture.open, { visitedOn: "2026-11-10" }, protocol),
    editVisit: () => editVisitAction(fixture.visit, { visitedOn: "2026-11-02", goAgain: true }, protocol),
    removeVisit: () => removeVisitAction(fixture.visit, protocol),
    reopen: () => reopenPlaceAction(fixture.done, protocol),
    setWant: async () => setWantAction(fixture.open, {
      ...await getWantState(w.db, w.ali, fixture.open), level: "strong", streamId: crypto.randomUUID(), sequence: 1,
    }, protocol),
  });

  for (const [label, protocol] of [["omitted", undefined], ["older", WRITE_PROTOCOL - 1], ["unknown", WRITE_PROTOCOL + 1]] as const) {
    for (const name of Object.keys(calls()) as (keyof ReturnType<typeof calls>)[]) {
      it(`${name} with ${label} protocol is refused with a refresh instruction and writes nothing`, async () => {
        const before = await snapshot();
        expect(await calls(protocol)[name]()).toEqual({ ok: false, error: STALE });
        expect(await snapshot()).toEqual(before);
      });
    }
  }

  it("the current protocol still works for every one of them (the fence is not a blanket refusal)", async () => {
    const current = calls(WRITE_PROTOCOL);
    for (const name of Object.keys(current) as (keyof typeof current)[]) {
      if (name === "deletePlace" || name === "markVisited") continue; // they would invalidate later calls' fixtures
      expect(await current[name](), name).toMatchObject({ ok: true });
    }
    expect(await current.markVisited()).toMatchObject({ ok: true });
    expect(await current.deletePlace()).toMatchObject({ ok: true });
  });
});

describe("the pin screen's save (#248)", () => {
  it("a pin screen built before #248 (no starting spot) is refused with the old-page line and writes nothing", async () => {
    const before = await snapshot();
    expect(await setLocationAction(fixture.open, 35.7, 51.4, WRITE_PROTOCOL)).toEqual({ ok: false, error: STALE });
    expect(await snapshot()).toEqual(before);
  });

  it("stores the spot with the server's lookup of it", async () => {
    expect(await setLocationAction(fixture.open, 35.7, 51.4, WRITE_PROTOCOL, { lat: null, lng: null, address: null, city: null })).toEqual({ ok: true });
    const [row] = await w.db.select().from(places).where(sql`${places.id} = ${fixture.open}`);
    expect(row).toMatchObject({ lat: 35.7, lng: 51.4, address: "خیابان آزمایشی", city: "تهران", name: "باز" });
  });
});
