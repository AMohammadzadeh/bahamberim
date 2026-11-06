import { withRequestLogging } from "@/lib/request-log";
import { logger } from "@/lib/logger";
import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

// Must answer for real on every call, not a copy made at build time.
export const dynamic = "force-dynamic";

/** For the server's monitoring: 200 when the app and its database answer. */
export async function GET() {
  return withRequestLogging(async () => {
    try {
      await (await getDb()).execute(sql`select 1`);
      logger.info("health check passed");
      return NextResponse.json({ ok: true });
    } catch (error) {
      logger.error("health check failed", { error });
      return NextResponse.json({ ok: false }, { status: 503 });
    }
  });
}
