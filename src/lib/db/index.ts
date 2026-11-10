import { mkdir } from "node:fs/promises";
import path from "node:path";
import { logger } from "../logger";
import * as schema from "./schema";
import type { Db } from "./types";

const migrationsFolder = path.join(process.cwd(), "drizzle");

const g = globalThis as unknown as { __bahamBerimDb?: Promise<Db> };

/**
 * The app database. With DATABASE_URL set it is a normal Postgres server (production);
 * without it, an embedded Postgres (PGlite) stored in .data/pglite is used, so the app runs
 * with no database install. Embedded mode is for development: one process only.
 */
export function getDb(): Promise<Db> {
  if (!g.__bahamBerimDb) {
    const starting = init();
    // a failed start must not be remembered, or the app would never recover
    starting.catch(() => {
      if (g.__bahamBerimDb === starting) g.__bahamBerimDb = undefined;
    });
    g.__bahamBerimDb = starting;
  }
  return g.__bahamBerimDb;
}

async function init(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const pool = new Pool({ connectionString: url });
    // An idle pooled connection can be ended by the server (the member-wants cutover fence terminates the app's
    // sessions so they reconnect read-only, then read-write). Without a listener node-postgres re-throws that as an
    // unhandled 'error' event and the process exits; the pool already drops the client and opens a new one.
    pool.on("error", () => logger.warn("database connection ended by the server"));
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder });
    return db as unknown as Db;
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pglite");
  await mkdir(path.dirname(dir), { recursive: true });
  const db = drizzle(new PGlite(dir), { schema });
  await migrate(db, { migrationsFolder });
  return db as unknown as Db;
}
