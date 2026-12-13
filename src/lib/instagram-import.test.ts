import { afterEach, expect, it, vi } from "vitest";
import { readImport, receiveInstagram, startImport as tryStartImport, venueQuery } from "./instagram-import";
import { logger } from "./logger";

function startImport(destination: Parameters<typeof tryStartImport>[0]) {
  const session = tryStartImport(destination);
  if (!session) throw Error("Session unavailable");
  return session;
}

it.each([
  ["📍 كافه‌ رستوران چيز فکتوری | تهران\n@somebody #food", "کافه رستوران چیز فکتوری"],
  ["امشب کجا بریم؟\nنام مکان: خانه هنرمندان\nتلفن ۰۹۱۲۳۴۵۶۷۸۹", "خانه هنرمندان"],
  ["#کافه_نزدیک ☕️", "کافه نزدیک"],
  ["Cafe Luna • Tehran", "Cafe Luna"],
  ["Blue Garden Restaurant", "Blue Garden Restaurant"],
  ["کافه چنار\nرستوران باغ", ""],
  ["کافه چنار، رستوران باغ", ""],
  ["کافه چنار و کافه باغ", ""],
  ["📍 Follow us for more", ""],
  ["📍 BB-abcdefghijklmn", ""],
  ["📍 کافه BB-abc_de-fghijkl", ""],
  ["کافه", ""],
  ["بهترین کافه تهران رو دیدی؟", ""],
  ["کافه جدید رو امتحان کن", ""],
  ["@cafe_user https://example.com", ""],
  ["کافه ۰۹۱۲۳۴۵۶۷۸۹", ""],
  ["", ""],
])("offers a venue search only for an unambiguous name in %s", (title, query) => {
  expect(venueQuery(title)).toBe(query);
});

afterEach(() => vi.unstubAllEnvs());

it("falls back to ordinary search at capacity and admits a new request once a slot opens", () => {
  vi.stubEnv("BOXAPI_ACCOUNT_ID", "brand");
  vi.stubEnv("BOXAPI_WEBHOOK_SECRET", "fixture");
  vi.stubEnv("BOXAPI_VENUE_IMPORT", "1");
  const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
  const active = [];
  try {
    for (let i = 0; i < 256; i++) {
      const destination = { owner: "owner-" + i, list: "test" };
      active.push({ ...destination, key: startImport(destination).key });
    }
    const next = { owner: "next", list: "test" };
    expect(tryStartImport(next)).toBeNull();
    expect(warn).toHaveBeenCalledWith("Instagram import capacity reached");
    readImport({ ...active[0], cancel: true });
    active.push({ ...next, key: startImport(next).key });
  } finally {
    for (const session of active) readImport({ ...session, cancel: true });
    warn.mockRestore();
  }
});

it.each(["completed", "cancelled"])("never reactivates an older code after a newer pairing is %s", (end) => {
  vi.stubEnv("BOXAPI_ACCOUNT_ID", "brand");
  vi.stubEnv("BOXAPI_WEBHOOK_SECRET", "fixture");
  vi.stubEnv("BOXAPI_VENUE_IMPORT", "1");
  const a = { owner: "first", list: "one" };
  const b = { owner: "second", list: "two" };
  const older = startImport(a);
  const newer = startImport(b);
  const sender = "delayed-" + end;
  const now = Date.now();
  receiveInstagram({ sender, timestamp: now + 1, text: newer.code, titles: [] });
  if (end === "completed") {
    receiveInstagram({ sender, timestamp: now + 2, text: "", titles: ["کافه باغ"] });
    expect(readImport({ ...b, key: newer.key }).status).toBe("ready");
  } else {
    readImport({ ...b, key: newer.key, cancel: true });
  }
  receiveInstagram({ sender, timestamp: now, text: older.code, titles: [] });
  receiveInstagram({ sender, timestamp: now + 3, text: "", titles: ["کافه خصوصی"] });
  expect(readImport({ ...a, key: older.key }).status).toBe("waiting");
  const fresh = startImport(a);
  receiveInstagram({ sender, timestamp: now + 4, text: fresh.code, titles: [] });
  expect(readImport({ ...a, key: fresh.key }).status).toBe("paired");
});

it("requires explicit opt-in and cancels superseded codes without enabling a permanent inbox", () => {
  vi.stubEnv("BOXAPI_ACCOUNT_ID", "brand");
  vi.stubEnv("BOXAPI_WEBHOOK_SECRET", "fixture");
  vi.stubEnv("BOXAPI_VENUE_IMPORT", "");
  expect(() => startImport({ owner: "person", list: "a" })).toThrow();
  vi.stubEnv("BOXAPI_VENUE_IMPORT", "1");
  const old = startImport({ owner: "person", list: "a" });
  const { code, key } = startImport({ owner: "person", list: "b" });
  expect(readImport({ owner: "person", list: "a", key: old.key }).status).toBe("expired");
  readImport({ owner: "person", list: "b", key, cancel: true });
  receiveInstagram({ sender: "sender", timestamp: Date.now(), text: code, titles: ["کافه درخت"] });
  expect(readImport({ owner: "person", list: "b", key }).status).toBe("expired");
});

it("allows a manual query when a paired share has no reliable title", () => {
  vi.stubEnv("BOXAPI_ACCOUNT_ID", "brand");
  vi.stubEnv("BOXAPI_WEBHOOK_SECRET", "fixture");
  vi.stubEnv("BOXAPI_VENUE_IMPORT", "1");
  const { code, key } = startImport({ owner: "person", list: "a" });
  receiveInstagram({ sender: "sender", timestamp: Date.now(), text: code, titles: [] });
  receiveInstagram({ sender: "sender", timestamp: Date.now() + 1, text: "", titles: [""] });
  expect(readImport({ owner: "person", list: "a", key })).toEqual({ status: "ready", query: "" });
});
