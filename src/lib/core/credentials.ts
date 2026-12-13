import { createHash } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { config } from "../config";
import { authThrottles, recoveryApprovals, sessions, users } from "../db/schema";
import type { Db } from "../db/types";
import { checkLoginCode, claimLoginCode, consumeLoginCode, createSession, nameSchema, normalizeEmail, requestLoginCode } from "./auth";
import { DomainError } from "./errors";
import type { Mailer } from "./mailer";
import { hashPassword, normalizeUsername, spendPasswordTime, validatePassword, verifyPassword } from "./password";
import { takeAttempt } from "./throttle";

/**
 * Sign-in with a username and password, next to the email code. A new account gets an email at
 * sign-up, verified by a code before the account exists, so a forgotten password can be reset.
 * Older accounts made without one can add it later (see addEmailToAccount). An email is never
 * linked to an account because someone typed it: only a code sent to that address counts.
 */

const BAD_CREDENTIALS = "نام کاربری یا رمز عبور درست نیست";

function requireEnabled() {
  if (!config.passwordLogin) throw new DomainError("unavailable", "ورود با نام کاربری فعلاً در دسترس نیست");
}

const tooMany = () => new DomainError("rate_limited", "چند بار تلاش کردی. چند دقیقه دیگه دوباره امتحان کن");

export interface PasswordUser {
  id: string;
  name: string | null;
}

export interface SignupInput {
  username: string;
  name: string;
  password: string;
  email: string;
}

const notText = () => new DomainError("invalid", "اطلاعات فرم درست نیست");

/** Checks every sign-up field. The input comes from a server action, so nothing is trusted. */
function parseSignup(input: SignupInput) {
  if ([input.username, input.name, input.password, input.email].some((v) => typeof v !== "string")) throw notText();
  const username = normalizeUsername(input.username);
  const name = nameSchema.safeParse(input.name);
  if (!name.success) throw new DomainError("invalid", name.error.issues[0].message);
  const password = validatePassword(input.password, username);
  const email = normalizeEmail(input.email);
  return { username, name: name.data, password, email };
}

const usernameTaken = () => new DomainError("conflict", "این نام کاربری قبلاً گرفته شده. یکی دیگه انتخاب کن");
const emailHasAccount = () =>
  new DomainError(
    "conflict",
    "این ایمیل قبلاً حساب داره. حساب‌ها خودکار یکی نمی‌شن؛ از صفحهٔ ورود با کد همین ایمیل وارد شو",
  );

async function refuseTakenUsername(db: Db, username: string) {
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
  if (existing) throw usernameTaken();
}

/**
 * Sign-up, step 1: checks the fields and sends a code to the email. No account exists yet. The
 * code mail goes out whether or not the address already has an account; only its owner learns
 * that, in step 2.
 */
export async function requestSignupCode(
  db: Db,
  mailer: Mailer,
  input: SignupInput,
  context: { address: string; now?: Date },
): Promise<string> {
  requireEnabled();
  const signup = parseSignup(input);
  await refuseTakenUsername(db, signup.username);
  await requestLoginCode(db, mailer, signup.email, context);
  return signup.email;
}

/**
 * Sign-up, step 2: the code proves the person owns the email, and only then is the account
 * created, with the username, password and that verified email together. An email that already
 * belongs to an account is refused: the accounts are never merged.
 */
export async function registerWithPassword(
  db: Db,
  input: SignupInput & { code: string },
  context: { address: string; now?: Date },
): Promise<PasswordUser> {
  requireEnabled();
  const now = context.now ?? new Date();
  const signup = parseSignup(input);
  if (typeof input.code !== "string") throw notText();
  await refuseTakenUsername(db, signup.username);

  const codeId = await checkLoginCode(db, signup.email, input.code, now);
  const [owner] = await db.select({ id: users.id }).from(users).where(eq(users.email, signup.email));
  if (owner) throw emailHasAccount();
  if (!(await takeAttempt(db, `signup:ip:${context.address}`, config.passwordSignupsPerAddress, now))) throw tooMany();

  const passwordHash = await hashPassword(signup.password);
  try {
    return await db.transaction(async (tx) => {
      await claimLoginCode(tx, codeId, now);
      const [created] = await tx
        .insert(users)
        .values({ username: signup.username, passwordHash, name: signup.name, email: signup.email, createdAt: now })
        .returning({ id: users.id, name: users.name });
      return created;
    });
  } catch (error) {
    if (error instanceof DomainError) throw error;
    // two sign-ups racing for the same name or email: the unique indexes decide, the code stays unused
    const [name] = await db.select({ id: users.id }).from(users).where(eq(users.username, signup.username));
    if (name) throw usernameTaken();
    const [mail] = await db.select({ id: users.id }).from(users).where(eq(users.email, signup.email));
    if (mail) throw emailHasAccount();
    throw error;
  }
}

/**
 * Starts a session for a password just verified against `verifiedHash`. The user row is locked
 * and must still hold that hash, so a login that checked the old password cannot add a session
 * after a reset has changed the password and ended the account's sessions.
 */
async function startPasswordSession(db: Db, userId: string, verifiedHash: string, now: Date): Promise<string> {
  return db.transaction(async (tx) => {
    const [still] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, userId), eq(users.passwordHash, verifiedHash)))
      .for("update");
    if (!still) throw new DomainError("wrong_credentials", BAD_CREDENTIALS);
    return createSession(tx, userId, now);
  });
}

/** Checks the username and password and starts a session for that account. */
export async function loginWithPassword(
  db: Db,
  input: { username: string; password: string },
  context: { address: string; now?: Date },
): Promise<PasswordUser & { token: string }> {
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

  const token = await startPasswordSession(db, user.id, user.passwordHash, now);
  await db.delete(authThrottles).where(eq(authThrottles.key, `login:user:${typed}`));
  return { id: user.id, name: user.name, token };
}

/** Step 1 of adding an email to a username account: send a code to that address. */
export async function requestEmailForAccount(
  db: Db,
  mailer: Mailer,
  userId: string,
  rawEmail: string,
  context: { address: string; now?: Date },
): Promise<void> {
  const [user] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId));
  if (!user) throw new DomainError("forbidden", "لطفاً دوباره وارد شو");
  if (user.email) throw new DomainError("conflict", "برای این حساب قبلاً ایمیل ثبت شده");
  // the same answer whether or not the address belongs to another account: only its owner,
  // who can read the code, learns anything in the next step
  await requestLoginCode(db, mailer, rawEmail, context);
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

/**
 * Forgotten password, step 1: send a code to the address. It is the ordinary sign-in code, sent
 * the same way and limited the same way whether or not the address is on an account, so the
 * request tells nobody which emails have one.
 */
export async function requestPasswordReset(
  db: Db,
  mailer: Mailer,
  rawEmail: string,
  context: { address: string; now?: Date },
): Promise<void> {
  requireEnabled();
  await requestLoginCode(db, mailer, rawEmail, context);
}

/**
 * Step 2: the inbox code proves address ownership. Linking a new address also requires
 * a matching operator approval. The same account keeps its id and lists and
 * gets the new password, every earlier session ends, the username lock is lifted and a new
 * session starts, in one transaction that also uses the code up. A refused password leaves the
 * code usable (each check still spends one of its attempts). No account is created.
 */
export async function resetPasswordWithEmailCode(
  db: Db,
  input: { email: string; code: string; password: string; approval?: string },
  context: { now?: Date } = {},
): Promise<PasswordUser & { token: string }> {
  requireEnabled();
  const now = context.now ?? new Date();
  if (typeof input.email !== "string" || typeof input.code !== "string" || typeof input.password !== "string") {
    throw notText();
  }
  const email = normalizeEmail(input.email);
  // the general rules first, so an obviously weak password does not spend an attempt
  validatePassword(input.password);

  const codeId = await checkLoginCode(db, email, input.code, now);
  const invalidApproval = () => new DomainError("expired", "کلید بازیابی معتبر نیست. از پشتیبانی کلید جدید بگیر.");
  const fields = { id: users.id, name: users.name, username: users.username };
  let digest: string | undefined;
  if (input.approval !== undefined) {
    if (typeof input.approval !== "string" || !/^[a-f0-9]{32}$/.test(input.approval)) throw invalidApproval();
    digest = createHash("sha256").update(input.approval + ":" + email).digest("hex");
  }
  const [user] = digest
    ? await db.select(fields).from(users).innerJoin(recoveryApprovals, eq(users.id, recoveryApprovals.userId))
        .where(and(eq(recoveryApprovals.digest, digest), gt(recoveryApprovals.expiresAt, now), isNull(users.email)))
    : await db.select(fields).from(users).where(eq(users.email, email));
  if (digest) {
    if (!user?.username) throw invalidApproval();
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
    if (existing) throw new DomainError("conflict", "این ایمیل روی یه حساب دیگه ثبت شده. برای تغییر ایمیل به پشتیبانی پیام بده.");
  }
  if (!user?.username) throw new DomainError("not_found", "این ایمیل روی هیچ حسابی با نام کاربری ثبت نشده");
  // only now, after the code proved the address, may the username rule answer
  const password = validatePassword(input.password, user.username);
  const passwordHash = await hashPassword(password);

  const token = await db.transaction(async (tx) => {
    await claimLoginCode(tx, codeId, now);
    // this update locks the row: an in-flight password login waits for it, then fails its hash check
    if (digest) {
      const [claimed] = await tx.delete(recoveryApprovals).where(and(
        eq(recoveryApprovals.userId, user.id),
        eq(recoveryApprovals.digest, digest),
        gt(recoveryApprovals.expiresAt, sql`clock_timestamp()`),
      )).returning({ id: recoveryApprovals.userId });
      if (!claimed) throw invalidApproval();
      const [linked] = await tx.update(users).set({ passwordHash, email })
        .where(and(eq(users.id, user.id), isNull(users.email))).returning({ id: users.id });
      if (!linked) throw invalidApproval();
    } else {
      await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
    }
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
    await tx.delete(authThrottles).where(eq(authThrottles.key, `login:user:${user.username}`));
    return createSession(tx, user.id, now);
  });
  return { id: user.id, name: user.name, token };
}
