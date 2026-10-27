import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/** Works with both PGlite (development, tests) and node-postgres (production). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
