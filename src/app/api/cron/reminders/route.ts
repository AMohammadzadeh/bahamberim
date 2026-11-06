import { withRequestLogging } from "@/lib/request-log";
import { NextResponse } from "next/server";
import { createMailer } from "@/lib/smtp";
import { sendWeeklyReminders } from "@/lib/core/reminders";
import { getDb } from "@/lib/db";

/**
 * Sends the weekly reminder emails. Meant to be called once a day (or week) by a scheduler on
 * the server, with the header `Authorization: Bearer <CRON_SECRET>`. It does nothing unless
 * CRON_SECRET is set, so it can never be triggered by strangers.
 */
export async function POST(request: Request) {
  return withRequestLogging(async () => {
    const secret = process.env.CRON_SECRET;
    if (!secret) return new NextResponse(null, { status: 404 });
    if (request.headers.get("authorization") !== `Bearer ${secret}`) {
      return new NextResponse(null, { status: 401 });
    }
    const db = await getDb();
    const result = await sendWeeklyReminders(db, createMailer(db));
    return NextResponse.json(result);
  });
}
