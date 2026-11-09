import { mailFailure, recordMailOutcome, type MailFailure } from "./mail-diagnostics";
import nodemailer from "nodemailer";
import { lt, sql } from "drizzle-orm";
import { config } from "./config";
import { mailSendWindows } from "./db/schema";
import type { Db } from "./db/types";
import { DomainError } from "./core/errors";
import { createOutboxMailer, type EmailKind, type Mailer } from "./core/mailer";
import { SUPPORT_EMAIL } from "./core/login-email";

const unavailable = () => new DomainError("unavailable", "ارسال ایمیل فعلاً ممکن نیست. کمی بعد دوباره امتحان کن");

function limit(name: string, fallback: number): number {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 1) throw unavailable();
  return value;
}

/** A cap at or above the shared limit would leave login codes no headroom, so it fails closed. */
function notificationLimit(name: string, shared: number): number {
  const max = limit(name, Math.floor(shared / 2));
  if (max >= shared) throw unavailable();
  return max;
}

/**
 * Atomic reservations keep concurrent workers within the shared mail budget. Every mail counts
 * against the shared windows; everything except a login code also stops at its own lower cap,
 * so a burst of notifications can never use up the headroom that sign-in depends on.
 */
export async function reserveMailBudget(db: Db, kind: EmailKind, now = new Date()) {
  const iso = now.toISOString();
  const hourly = limit("SMTP_HOURLY_LIMIT", 80);
  const daily = limit("SMTP_DAILY_LIMIT", 400);
  const windows = [
    { key: `hour:${iso.slice(0, 13)}`, max: hourly },
    { key: `day:${iso.slice(0, 10)}`, max: daily },
  ];
  if (kind !== "login_code") {
    windows.unshift(
      { key: `notification-hour:${iso.slice(0, 13)}`, max: notificationLimit("SMTP_NOTIFICATION_HOURLY_LIMIT", hourly) },
      { key: `notification-day:${iso.slice(0, 10)}`, max: notificationLimit("SMTP_NOTIFICATION_DAILY_LIMIT", daily) },
    );
  }
  await db.transaction(async (tx) => {
    for (const window of windows) {
      const rows = await tx.insert(mailSendWindows)
        .values({ window: window.key, attempts: 1 })
        .onConflictDoUpdate({
          target: mailSendWindows.window,
          set: { attempts: sql`${mailSendWindows.attempts} + 1` },
          setWhere: lt(mailSendWindows.attempts, window.max),
        }).returning({ attempts: mailSendWindows.attempts });
      if (!rows.length) throw new DomainError("rate_limited", "سقف ارسال ایمیل پر شده. لطفاً بعداً دوباره امتحان کن");
    }
  });
}

export function createMailer(db: Db): Mailer {
  if (config.mailMode === "mock") return createOutboxMailer(db);
  if (config.mailMode !== "smtp") { recordMailOutcome("configuration", Date.now(), "configuration"); throw unavailable(); }

  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM;
  const port = Number(process.env.SMTP_PORT ?? 587);
  if (!host || !user || !pass || !from || ![465, 587].includes(port)) { recordMailOutcome("configuration", Date.now(), "configuration"); throw unavailable(); }

  const transport = (() => {
    try { return nodemailer.createTransport({
    host, port, secure: port === 465, requireTLS: port === 587,
    auth: { user, pass },
    tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 15_000,
    logger: false, debug: false,
    }); } catch {
      recordMailOutcome("configuration", Date.now(), "configuration");
      throw unavailable();
    }
  })();
  return {
    async send(email) {
      const started = Date.now();
      let failure: MailFailure | undefined;
      try {
        await reserveMailBudget(db, email.kind);
      } catch (error) {
        failure = error instanceof DomainError ? (error.code === "rate_limited" ? "quota" : "configuration") : "unknown";
        recordMailOutcome(email.kind, started, failure);
        throw error;
      }
      try {
        const result = await transport.sendMail({
          from, to: email.to, subject: email.subject, text: email.body,
          html: email.html, replyTo: SUPPORT_EMAIL,
          disableFileAccess: true, disableUrlAccess: true,
        });
        if (result.rejected.length || !result.accepted.length) { failure = "rejection"; throw unavailable(); }
      } catch (error) {
        failure ??= mailFailure(error);
        // SMTP errors may contain recipient/provider details. Never log or expose them.
        throw unavailable();
      } finally {
        recordMailOutcome(email.kind, started, failure);
        transport.close();
      }
    },
  };
}
