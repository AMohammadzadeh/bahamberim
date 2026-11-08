import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach } from "vitest";
import * as schema from "./schema";

// Vitest isolates modules per file. Share only the pristine bytes, never a live database.
let template: Promise<Blob> | undefined;
const clients = new Set<PGlite>();

afterEach(async () => {
  const owned = [...clients];
  clients.clear();
  await Promise.all(owned.map((client) => client.close()));
});

async function migratedTemplate(): Promise<Blob> {
  const client = new PGlite();
  try {
    await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), "drizzle") });
    return await client.dumpDataDir("none");
  } finally {
    await client.close();
  }
}

/**
 * A separate migrated Postgres per call, closed automatically after the test.
 * Call per test (beforeEach/it), not in beforeAll; import this module statically,
 * since its afterEach hook registers when the test file loads it.
 */
export async function createTestDb() {
  template ??= migratedTemplate();
  const client = new PGlite({ loadDataDir: await template });
  clients.add(client);
  await client.waitReady;
  return drizzle(client, { schema });
}
