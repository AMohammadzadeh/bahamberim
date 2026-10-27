/** Product settings that more than one place needs. */
export const config = {
  /** "mock": emails go to the outbox/console and every sign-in code is `mockCode`. */
  mailMode: process.env.MAIL_MODE ?? (process.env.NODE_ENV === "production" ? "smtp" : "mock"),
  /** The sign-in code in mock mode. */
  mockCode: "12345",
  /** Digits in a sign-in code (matches the mock code). The Figma design shows 6; change both together. */
  codeLength: 5,
  codeTtlMinutes: 10,
  maxCodeAttempts: 5,
  maxCodesPer10Minutes: 5,
  sessionDays: 30,
  inviteDays: 7,
  /** How long a deleted place can be restored. */
  restoreDays: 30,
  /** Days between weekly reminder emails. */
  reminderIntervalDays: 7,
  /** Public address of the app, used in links inside emails. */
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
} as const;

export const SESSION_COOKIE = "bb_session";
