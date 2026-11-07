/** A wrong hop count would put every visitor in one bucket, so it stops the app instead. */
export function parseProxyHops(value: string | undefined): number {
  if (value === undefined) return 1;
  const hops = /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(hops)) throw new Error(`TRUSTED_PROXY_HOPS must be a positive whole number, got "${value}"`);
  return hops;
}

/** Product settings that more than one place needs. */
export const config = {
  /** Off until the owner approves privacy disclosure and activation (#174). */
  productEvents: process.env.PRODUCT_EVENTS === "1",
  /** "mock": emails go to the outbox/console and every sign-in code is `mockCode`. */
  mailMode: process.env.MAIL_MODE ?? (process.env.NODE_ENV === "production" ? "smtp" : "mock"),
  /** The sign-in code in mock mode. */
  mockCode: "12345",
  /** Digits in a sign-in code (matches the mock code and the Figma design). */
  codeLength: 5,
  codeTtlMinutes: 10,
  maxCodeAttempts: 5,
  maxCodesPer10Minutes: 5,
  /** Sign-in codes one network address can request in one attempt window. */
  maxCodesPerAddress: 10,
  /** Proxies in front of the app that append to x-forwarded-for. See client-address.ts. */
  trustedProxyHops: parseProxyHops(process.env.TRUSTED_PROXY_HOPS),
  sessionDays: 30,
  /**
   * Username-and-password sign-in, next to the email code. Set PASSWORD_LOGIN=1 to turn it on
   * (or 0 to turn it off); without the variable it is on everywhere except production.
   * Keep it on until people have a verified email or phone to sign in with.
   */
  passwordLogin: (process.env.PASSWORD_LOGIN ?? (process.env.NODE_ENV === "production" ? "0" : "1")) === "1",
  /** Password sign-in attempts per username, and per network address, in one window. */
  passwordAttemptsPerUsername: 8,
  passwordAttemptsPerAddress: 40,
  passwordSignupsPerAddress: 10,
  passwordAttemptWindowMinutes: 15,
  inviteDays: 7,
  /** How long a deleted place can be restored. */
  restoreDays: 30,
  /** Days between weekly reminder emails. */
  reminderIntervalDays: 7,
  /** Public address of the app, used in links inside emails. */
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
} as const;

export const SESSION_COOKIE = "bb_session";
