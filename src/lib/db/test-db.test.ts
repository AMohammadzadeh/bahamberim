import { expect, it, onTestFinished } from "vitest";
import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { createTestDb } from "./test-db";
import { users } from "./schema";

it("restores migrations into independent databases, including simultaneous calls", async () => {
  const [first, second] = await Promise.all([createTestDb(), createTestDb()]);
  await first.insert(users).values({ email: "isolation@example.com", name: "First" });
  expect(await second.select().from(users)).toEqual([]);
  await second.insert(users).values({ email: "isolation@example.com", name: "Second" });
  expect((await first.select().from(users))[0].name).toBe("First");
  expect((await second.select().from(users))[0].name).toBe("Second");

  // afterEach has already run when onTestFinished executes.
  onTestFinished(() => {
    expect(first.$client.closed).toBe(true);
    expect(second.$client.closed).toBe(true);
  });
});

it("starts empty again and preserves real constraints and transaction rollback", async () => {
  const db = await createTestDb();
  expect(await db.select().from(users)).toEqual([]);
  await expect(db.transaction(async (tx) => {
    await tx.insert(users).values({ email: "rollback@example.com" });
    throw new Error("rollback this transaction");
  })).rejects.toThrow("rollback this transaction");
  expect(await db.select().from(users)).toEqual([]);
  await db.insert(users).values({ email: "unique@example.com" });
  await expect(db.insert(users).values({ email: "unique@example.com" })).rejects.toThrow();
  // Every migration in the on-disk journal was applied to the template.
  const applied = await db.execute(sql`select hash from drizzle.__drizzle_migrations order by id`);
  expect(applied.rows.map((row) => row.hash)).toEqual(
    readMigrationFiles({ migrationsFolder: "drizzle" }).map((migration) => migration.hash),
  );
});
