import { createHash, randomBytes, randomInt } from "node:crypto";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { config } from "../config";
import { loginCodes, sessions, users } from "../db/schema";
import type { Db } from "../db/types";
import { DomainError } from "./errors";
import type { Mailer } from "./mailer";
import { renderLoginEmail } from "./login-email";
import { takeAttempt } from "./throttle";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const minutes = (n: number) => n * 60_000;
const days = (n: number) => n * 86_400_000;

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

export function normalizeEmail(raw: string): string {
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) throw new DomainError("invalid", "ایمیل درست نیست");
  return parsed.data;
}

const codeHash = (email: string, code: string) => sha256(`${email}:${code}`);

function generateCode(): string {
  if (config.mailMode === "mock") return config.mockCode;
  return Array.from({ length: config.codeLength }, () => randomInt(0, 10)).join("");
}

/**
 * Creates a sign-in code for the email and sends it. Limited per address as well as per email,
 * with one answer for both: neither limit looks at whether the email has an account.
 */
export async function requestLoginCode(
  db: Db,
  mailer: Mailer,
  rawEmail: string,
  context: { address: string; now?: Date },
): Promise<void> {
  const now = context.now ?? new Date();
  const email = normalizeEmail(rawEmail);
  if (config.mailMode !== "mock" && config.mailMode !== "smtp") {
    throw new DomainError("unavailable", "ارسال ایمیل هنوز تنظیم نشده");
  }

  const tooMany = () => new DomainError("rate_limited", "چند بار درخواست دادی. چند دقیقه صبر کن و دوباره امتحان کن");
  if (!(await takeAttempt(db, `code:ip:${context.address}`, config.maxCodesPerAddress, now))) throw tooMany();

  const since = new Date(now.getTime() - minutes(10));
  const recent = await db
    .select({ id: loginCodes.id })
    .from(loginCodes)
    .where(and(eq(loginCodes.email, email), gt(loginCodes.createdAt, since)));
  if (recent.length >= config.maxCodesPer10Minutes) throw tooMany();

  const code = generateCode();
  await db.insert(loginCodes).values({
    email,
    codeHash: codeHash(email, code),
    expiresAt: new Date(now.getTime() + minutes(config.codeTtlMinutes)),
    createdAt: now,
  });
  await mailer.send({
    to: email,
    kind: "login_code",
    subject: "کد ورود به باهم بریم",
    ...renderLoginEmail(code, config.codeTtlMinutes, config.appUrl),
  });
}

export interface VerifiedUser {
  id: string;
  email: string;
  name: string | null;
  isNew: boolean;
}

/**
 * Checks a code sent to a normalized email and marks it used. Wrong, expired and over-tried
 * codes throw; nothing else is changed. Shared by email sign-in and by adding an email to
 * an account that signs in with a username.
 */
export async function consumeLoginCode(db: Db, email: string, code: string, now = new Date()): Promise<void> {
  const [row] = await db
    .select()
    .from(loginCodes)
    .where(and(eq(loginCodes.email, email), isNull(loginCodes.usedAt)))
    .orderBy(desc(loginCodes.createdAt))
    .limit(1);

  if (!row) throw new DomainError("expired", "کدی برای این ایمیل نیست. دوباره کد بگیر");
  if (row.expiresAt.getTime() <= now.getTime()) {
    throw new DomainError("expired", "کد منقضی شده. دوباره کد بگیر");
  }
  if (row.attempts >= config.maxCodeAttempts) {
    throw new DomainError("rate_limited", "چند بار اشتباه زدی. دوباره کد بگیر");
  }
  if (row.codeHash !== codeHash(email, code.trim())) {
    await db
      .update(loginCodes)
      .set({ attempts: row.attempts + 1 })
      .where(eq(loginCodes.id, row.id));
    throw new DomainError("wrong_code", "این کد درست نیست. دوباره وارد کن.");
  }

  await db.update(loginCodes).set({ usedAt: now }).where(eq(loginCodes.id, row.id));
}

/** Checks the code. A correct code is single-use and creates the account the first time. */
export async function verifyLoginCode(
  db: Db,
  rawEmail: string,
  code: string,
  now = new Date(),
): Promise<VerifiedUser> {
  const email = normalizeEmail(rawEmail);
  await consumeLoginCode(db, email, code, now);

  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (existing) {
    return { id: existing.id, email, name: existing.name, isNew: false };
  }
  const [created] = await db.insert(users).values({ email, createdAt: now }).returning();
  return { id: created.id, email, name: null, isNew: true };
}

/** Starts a session. The token goes in the cookie; only its hash is stored. */
export async function createSession(db: Db, userId: string, now = new Date()): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await db.insert(sessions).values({
    id: sha256(token),
    userId,
    expiresAt: new Date(now.getTime() + days(config.sessionDays)),
    createdAt: now,
  });
  return token;
}

export interface SessionUser {
  id: string;
  /** Null for accounts made with a username and password that have not verified an email. */
  email: string | null;
  username: string | null;
  name: string | null;
  remindWeekly: boolean;
  notifyAdded: boolean;
  notifyRemoved: boolean;
  notifyStatus: boolean;
  pushAdded: boolean;
  pushRemoved: boolean;
  pushStatus: boolean;
}

export async function getSessionUser(
  db: Db,
  token: string | undefined,
  now = new Date(),
): Promise<SessionUser | null> {
  if (!token) return null;
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      username: users.username,
      name: users.name,
      remindWeekly: users.remindWeekly,
      notifyAdded: users.notifyAdded,
      notifyRemoved: users.notifyRemoved,
      notifyStatus: users.notifyStatus,
      pushAdded: users.pushAdded,
      pushRemoved: users.pushRemoved,
      pushStatus: users.pushStatus,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, now)));
  return row ?? null;
}

export async function deleteSession(db: Db, token: string | undefined): Promise<void> {
  if (!token) return;
  await db.delete(sessions).where(eq(sessions.id, sha256(token)));
}

/** The switches on the notifications screen: email kinds and the weekly reminder, and phone kinds. */
export type NotificationSwitches = Partial<
  Pick<SessionUser, "remindWeekly" | "notifyAdded" | "notifyRemoved" | "notifyStatus" | "pushAdded" | "pushRemoved" | "pushStatus">
>;

export const nameSchema = z.string().trim().min(1, "اسم رو بنویس").max(40, "اسم خیلی بلنده");

export async function updateProfile(
  db: Db,
  userId: string,
  input: { name?: string } & NotificationSwitches,
): Promise<void> {
  const set: Partial<typeof users.$inferInsert> = {};
  if (input.name !== undefined) {
    const parsed = nameSchema.safeParse(input.name);
    if (!parsed.success) throw new DomainError("invalid", parsed.error.issues[0].message);
    set.name = parsed.data;
  }
  if (input.remindWeekly !== undefined) set.remindWeekly = input.remindWeekly;
  if (input.notifyAdded !== undefined) set.notifyAdded = input.notifyAdded;
  if (input.notifyRemoved !== undefined) set.notifyRemoved = input.notifyRemoved;
  if (input.notifyStatus !== undefined) set.notifyStatus = input.notifyStatus;
  if (input.pushAdded !== undefined) set.pushAdded = input.pushAdded;
  if (input.pushRemoved !== undefined) set.pushRemoved = input.pushRemoved;
  if (input.pushStatus !== undefined) set.pushStatus = input.pushStatus;
  if (Object.keys(set).length === 0) return;
  await db.update(users).set(set).where(eq(users.id, userId));
}
