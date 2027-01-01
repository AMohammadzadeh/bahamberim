import { expect, test } from "vitest";
import { createTestDb } from "./db/test-db";
import { designTrial, users } from "./db/schema";
import { readEdition, selectEdition } from "./design-trial";
import { sql } from "drizzle-orm";

test("trial is private, reversible, and subordinate to operator rollback", async () => {
  const db = await createTestDb();
  await db.insert(users).values([{ id: "owner" }, { id: "peer" }]);
  expect(await readEdition(db, "owner")).toBeNull();
  await selectEdition(db, "peer", "v1");
  expect(await readEdition(db, "peer")).toBeNull();
  await db.insert(designTrial).values({ userId: "owner", enabled: true });
  await expect(db.insert(designTrial).values({ id: 2, userId: "peer", enabled: true })).rejects.toThrow();
  await selectEdition(db, "peer", "current");
  expect(await readEdition(db, "peer")).toBeNull();
  expect(await readEdition(db, "owner")).toBe("v1");
  await selectEdition(db, "owner", "current");
  expect(await readEdition(db, "owner")).toBe("current");
  await db.update(designTrial).set({ enabled: false });
  await selectEdition(db, "owner", "v1");
  expect(await readEdition(db, "owner")).toBeNull();
  await db.update(designTrial).set({ enabled: true });
  expect(await readEdition(db, "owner")).toBe("current");
  await selectEdition(db, "owner", "v1");
  expect(await readEdition(db, "owner")).toBe("v1");
  await db.execute(sql`drop table design_trial`);
  expect(await readEdition(db, "owner")).toBeNull();
});
