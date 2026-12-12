import { afterEach, expect, it, vi } from "vitest";
import { readImport, receiveInstagram, startImport, venueQuery } from "./instagram-import";

it.each([
  ["📍 كافه‌ رستوران چيز فکتوری | تهران\n@somebody #food", "کافه رستوران چیز فکتوری"],
  ["امشب کجا بریم؟\nنام مکان: خانه هنرمندان\nتلفن ۰۹۱۲۳۴۵۶۷۸۹", "خانه هنرمندان"],
  ["#کافه_نزدیک ☕️", "کافه نزدیک"],
  ["Cafe Luna • Tehran", "Cafe Luna"],
  ["Blue Garden Restaurant", "Blue Garden Restaurant"],
  ["کافه چنار\nرستوران باغ", ""],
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

it("requires explicit opt-in and cancels superseded codes without enabling a permanent inbox", () => {
  vi.stubEnv("BOXAPI_ACCOUNT_ID", "brand");
  vi.stubEnv("BOXAPI_WEBHOOK_SECRET", "fixture");
  vi.stubEnv("BOXAPI_VENUE_IMPORT", "");
  expect(() => startImport("person", "a")).toThrow();
  vi.stubEnv("BOXAPI_VENUE_IMPORT", "1");
  const old = startImport("person", "a");
  const code = startImport("person", "b");
  expect(readImport("person", "a", old).status).toBe("expired");
  readImport("person", "b", code, true);
  receiveInstagram("sender", Date.now(), code, ["کافه درخت"]);
  expect(readImport("person", "b", code).status).toBe("expired");
});

it("allows a manual query when a paired share has no reliable title", () => {
  vi.stubEnv("BOXAPI_ACCOUNT_ID", "brand");
  vi.stubEnv("BOXAPI_WEBHOOK_SECRET", "fixture");
  vi.stubEnv("BOXAPI_VENUE_IMPORT", "1");
  const code = startImport("person", "a");
  receiveInstagram("sender", Date.now(), code, []);
  receiveInstagram("sender", Date.now(), "", [""]);
  expect(readImport("person", "a", code)).toEqual({ status: "ready", query: "" });
});
