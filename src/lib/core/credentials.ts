import { and, eq, isNull, sql } from "drizzle-orm";
import { config } from "../config";
import { authThrottles, users } from "../db/schema";
import type { Db } from "../db/types";
import { consumeLoginCode, nameSchema, normalizeEmail, requestLoginCode } from "./auth";
import { DomainError } from "./errors";
import type { Mailer } from "./mailer";
import { hashPassword, normalizeUsername, spendPasswordTime, validatePassword, verifyPassword } from "./password";

/**
 * Sign-in with a username and password, next to the email code. Accounts made this way have
 * no email until the person adds and verifies one (see addEmailToAccount). An email is never
 * linked to an account because someone typed it: only a code sent to that address counts.
 */

const BAD_CREDENTIALS = "نام کاربری یا رمز عبور درست نیست";
const minutes = (n: number) => n * 60_000;

function requireEnabled() {
  if (!config.passwordLogin) throw new DomainError("unavailable", "ورود با نام کاربری فعلاً در دسترس نیست");
}

/**
 * Counts one attempt for the key in a fixed window and says whether it is still allowed.
 * One atomic statement, so parallel requests cannot slip past the limit.
 */
export async function takeAttempt(db: Db, key: string, limit: number, now = new Date()): Promise<boolean> {
  const edge = new Date(now.getTime() - minutes(config.passwordAttemptWindowMinutes)).toISOString();
  const at = now.toISOString();
  const expired = sql`${authThrottles.windowStart} <= ${edge}::timestamptz`;
  const [row] = await db
    .insert(authThrottles)
    .values({ key, windowStart: now, count: 1 })
    .onConflictDoUpdate({
      target: authThrottles.key,
      set: {
        count: sql`case when ${expired} then 1 else ${authThrottles.count} + 1 end`,
        windowStart: sql`case when ${expired} then ${at}::timestamptz else ${authThrottles.windowStart} end`,
      },
    })
    .returning({ count: authThrottles.count });
  return row.count <= limit;
}

const tooMany = () => new DomainError("rate_limited", "چند بار تلاش کردی. چند دقیقه دیگه دوباره امتحان کن");

export interface PasswordUser {
  id: string;
  name: string | null;
}

export async function registerWithPassword(
  db: Db,
  input: { username: string; name: string; password: string },
  context: { address: string; now?: Date },
): Promise<PasswordUser> {
  requireEnabled();
  const now = context.now ?? new Date();
  if (!(await takeAttempt(db, `signup:ip:${context.address}`, config.passwordSignupsPerAddress, now))) throw tooMany();

  const username = normalizeUsername(input.username);
  const name = nameSchema.safeParse(input.name);
  if (!name.success) throw new DomainError("invalid", name.error.issues[0].message);
  const password = validatePassword(input.password, username);

  const taken = new DomainError("conflict", "این نام کاربری قبلاً گرفته شده. یکی دیگه انتخاب کن");
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
  if (existing) throw taken;

  const passwordHash = await hashPassword(password);
  try {
    const [created] = await db
      .insert(users)
      .values({ username, passwordHash, name: name.data, createdAt: now })
      .returning({ id: users.id, name: users.name });
    return created;
  } catch (error) {
    // two people picking the same name at the same moment: the unique index decides
    const [again] = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
    if (again) throw taken;
    throw error;
  }
}

export async function loginWithPassword(
  db: Db,
  input: { username: string; password: string },
  context: { address: string; now?: Date },
): Promise<PasswordUser> {
  requireEnabled();
  const now = context.now ?? new Date();
  const typed = input.username.normalize("NFKC").trim().toLowerCase().slice(0, 64);
  const password = input.password.normalize("NFKC").slice(0, 1024);

  // every attempt counts, whether or not the username exists, so the limit tells nothing
  if (!(await takeAttempt(db, `login:ip:${context.address}`, config.passwordAttemptsPerAddress, now))) throw tooMany();
  if (!(await takeAttempt(db, `login:user:${typed}`, config.passwordAttemptsPerUsername, now))) throw tooMany();

  const [user] = typed
    ? await db.select().from(users).where(eq(users.username, typed))
    : [];
  if (!user?.passwordHash) {
    await spendPasswordTime(password);
    throw new DomainError("wrong_credentials", BAD_CREDENTIALS);
  }
  if (!(await verifyPassword(password, user.passwordHash))) throw new DomainError("wrong_credentials", BAD_CREDENTIALS);

  await db.delete(authThrottles).where(eq(authThrottles.key, `login:user:${typed}`));
  return { id: user.id, name: user.name };
}

/** Step 1 of adding an email to a username account: send a code to that address. */
export async function requestEmailForAccount(
  db: Db,
  mailer: Mailer,
  userId: string,
  rawEmail: string,
  now = new Date(),
): Promise<void> {
  const [user] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId));
  if (!user) throw new DomainError("forbidden", "لطفاً دوباره وارد شو");
  if (user.email) throw new DomainError("conflict", "برای این حساب قبلاً ایمیل ثبت شده");
  // the same answer whether or not the address belongs to another account: only its owner,
  // who can read the code, learns anything in the next step
  await requestLoginCode(db, mailer, rawEmail, now);
}

/** Step 2: a correct code proves the person owns the address; only then is it attached. */
export async function addEmailToAccount(
  db: Db,
  userId: string,
  rawEmail: string,
  code: string,
  now = new Date(),
): Promise<string> {
  const email = normalizeEmail(rawEmail);
  const [user] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId));
  if (!user) throw new DomainError("forbidden", "لطفاً دوباره وارد شو");
  if (user.email) throw new DomainError("conflict", "برای این حساب قبلاً ایمیل ثبت شده");

  await consumeLoginCode(db, email, code, now);

  const inUse = new DomainError(
    "conflict",
    "این ایمیل برای یه حساب دیگه استفاده شده. حساب‌ها خودکار یکی نمی‌شن؛ با یه ایمیل دیگه امتحان کن",
  );
  const [other] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (other) throw inUse;
  try {
    await db
      .update(users)
      .set({ email })
      .where(and(eq(users.id, userId), isNull(users.email)));
  } catch (error) {
    const [again] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
    if (again) throw inUse;
    throw error;
  }
  return email;
}
