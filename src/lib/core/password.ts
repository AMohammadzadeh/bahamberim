import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { DomainError } from "./errors";

/**
 * Passwords are stored as scrypt hashes with a random salt per password. The format is
 * `scrypt$N$r$p$salt$hash` so the cost can be raised later without breaking old hashes.
 */
const COST = { N: 32_768, r: 8, p: 1 } as const;
const KEY_BYTES = 64;
const MAX_MEMORY = 128 * COST.N * COST.r * 2;

function derive(password: string, salt: Buffer, N: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_BYTES, { N, r, p, maxmem: Math.max(MAX_MEMORY, 256 * N * r) }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST.N, COST.r, COST.p);
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const [N, R, P] = [Number(n), Number(r), Number(p)];
  if (![N, R, P].every((v) => Number.isInteger(v) && v > 0)) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await derive(password, Buffer.from(salt, "base64"), N, R, P).catch(() => null);
  return actual !== null && actual.length === expected.length && timingSafeEqual(actual, expected);
}

let dummyHash: Promise<string> | undefined;

/**
 * Spends the same time as a real check, so an unknown username cannot be told apart from a
 * wrong password by how long the answer takes.
 */
export async function spendPasswordTime(password: string): Promise<void> {
  dummyHash ??= hashPassword("not-a-real-password");
  await verifyPassword(password, await dummyHash);
}

const USERNAME = /^[a-z0-9][a-z0-9_.]{2,23}$/;
const RESERVED_USERNAMES = new Set(["admin", "administrator", "root", "support", "system", "baham", "bahamberim", "baham_berim", "help"]);

/** Sign-in names are lower-case latin letters, digits, dot and underscore, 3 to 24 characters. */
export function normalizeUsername(raw: string): string {
  const name = raw.normalize("NFKC").trim().toLowerCase();
  if (!USERNAME.test(name) || RESERVED_USERNAMES.has(name)) {
    throw new DomainError(
      "invalid",
      "نام کاربری باید ۳ تا ۲۴ کاراکتر باشه و فقط حرف انگلیسی، عدد، نقطه و زیرخط داشته باشه",
    );
  }
  return name;
}

const COMMON_PASSWORDS = new Set([
  "12345678", "123456789", "1234567890", "11111111", "00000000", "87654321", "password", "password1", "password123",
  "qwertyui", "qwerty123", "qwertyuiop", "iloveyou", "abc12345", "abcd1234", "1q2w3e4r", "asdfghjk", "zxcvbnm1",
  "baham123", "bahamberim", "12341234", "123123123", "135792468", "09123456789", "admin123", "letmein1",
]);

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Checks a new password. Length matters, not character mix; very common passwords are refused. */
export function validatePassword(raw: string, username?: string): string {
  const password = raw.normalize("NFKC");
  if (password.length < PASSWORD_MIN) throw new DomainError("invalid", `رمز عبور باید حداقل ${PASSWORD_MIN} کاراکتر باشه`);
  if (password.length > PASSWORD_MAX) throw new DomainError("invalid", "رمز عبور خیلی بلنده");
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower) || /^(.)\1+$/.test(password) || (username && lower === username)) {
    throw new DomainError("invalid", "این رمز خیلی ساده‌ست. یه رمز سخت‌تر انتخاب کن");
  }
  return password;
}
