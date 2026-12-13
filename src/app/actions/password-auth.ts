"use server";

import { headers } from "next/headers";
import type { ActionResult } from "@/lib/action-result";
import { clientAddress } from "@/lib/client-address";
import { createSession, normalizeEmail } from "@/lib/core/auth";
import {
  addEmailToAccount,
  loginWithPassword,
  registerWithPassword,
  requestSignupCode,
  type SignupInput,
  requestEmailForAccount,
  requestPasswordReset,
  resetPasswordWithEmailCode,
} from "@/lib/core/credentials";
import { getDb } from "@/lib/db";
import { createMailer } from "@/lib/smtp";
import { setSessionCookie } from "@/lib/session";
import { safe, withUser } from "./safe";

/** Sign-up, step 1: check the fields and send a code to the email. No account is made yet. */
export async function requestSignupCodeAction(input: SignupInput): Promise<ActionResult<{ email: string }>> {
  return safe(async () => {
    const db = await getDb();
    return { email: await requestSignupCode(db, createMailer(db), input, { address: clientAddress(await headers()) }) };
  });
}

/** Step 2: the code proves the email; the account is made with it and signed in. */
export async function registerAction(input: SignupInput & { code: string }): Promise<ActionResult> {
  return safe(async () => {
    const db = await getDb();
    const user = await registerWithPassword(db, input, { address: clientAddress(await headers()) });
    await setSessionCookie(await createSession(db, user.id));
  });
}

export async function passwordLoginAction(input: {
  username: string;
  password: string;
}): Promise<ActionResult<{ hasName: boolean }>> {
  return safe(async () => {
    const db = await getDb();
    const user = await loginWithPassword(db, input, { address: clientAddress(await headers()) });
    await setSessionCookie(user.token);
    return { hasName: Boolean(user.name) };
  });
}

/** Adding an email to a username account, step 1: send a code to the address. */
export async function requestAccountEmailAction(email: string): Promise<ActionResult<{ email: string }>> {
  return withUser(async ({ db, user, mailer }) => {
    await requestEmailForAccount(db, mailer, user.id, email, { address: clientAddress(await headers()) });
    return { email: email.trim().toLowerCase() };
  });
}

/** Step 2: the code proves the address is theirs; only then is it added to the account. */
export async function confirmAccountEmailAction(email: string, code: string): Promise<ActionResult<{ email: string }>> {
  return withUser(async ({ db, user }) => ({ email: await addEmailToAccount(db, user.id, email, code) }));
}

/** Forgotten password, step 1: send a code to the email the account verified. */
export async function requestPasswordResetAction(email: string): Promise<ActionResult<{ email: string }>> {
  return safe(async () => {
    const db = await getDb();
    await requestPasswordReset(db, createMailer(db), email, { address: clientAddress(await headers()) });
    return { email: normalizeEmail(email) };
  });
}

/** Step 2: the code and a new password; the same account is signed in with it. */
export async function resetPasswordAction(input: {
  email: string;
  code: string;
  approval?: string;
  password: string;
}): Promise<ActionResult<{ hasName: boolean }>> {
  return safe(async () => {
    const db = await getDb();
    const user = await resetPasswordWithEmailCode(db, input);
    await setSessionCookie(user.token);
    return { hasName: Boolean(user.name) };
  });
}
