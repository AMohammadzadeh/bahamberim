import { NextResponse } from "next/server";
import { createOutboxMailer } from "@/lib/core/mailer";
import { sendWeeklyReminders } from "@/lib/core/reminders";
import { getDb } from "@/lib/db";

/**
 * Sends the weekly reminder emails. Meant to be called once a day (or week) by a scheduler on
 * the server, with the header `Authorization: Bearer <CRON_SECRET>`. It does nothing unless
 * CRON_SECRET is set, so it can never be triggered by strangers.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new NextResponse(null, { status: 404 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse(null, { status: 401 });
  }
  const db = await getDb();
  const sent = await sendWeeklyReminders(db, createOutboxMailer(db));
  return NextResponse.json({ sent });
}
