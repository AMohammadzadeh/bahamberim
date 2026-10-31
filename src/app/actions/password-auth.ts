"use server";

import { headers } from "next/headers";
import type { ActionResult } from "@/lib/action-result";
import { clientAddress } from "@/lib/client-address";
import { createSession } from "@/lib/core/auth";
import { addEmailToAccount, loginWithPassword, registerWithPassword, requestEmailForAccount } from "@/lib/core/credentials";
import { getDb } from "@/lib/db";
import { setSessionCookie } from "@/lib/session";
import { safe, withUser } from "./safe";

export async function registerAction(input: {
  username: string;
  name: string;
  password: string;
}): Promise<ActionResult> {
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
    await setSessionCookie(await createSession(db, user.id));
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
