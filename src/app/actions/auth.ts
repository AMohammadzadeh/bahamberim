"use server";

import { headers } from "next/headers";
import type { ActionResult } from "@/lib/action-result";
import { clientAddress } from "@/lib/client-address";
import { createSession, deleteSession, requestLoginCode, updateProfile, verifyLoginCode } from "@/lib/core/auth";
import { createMailer } from "@/lib/smtp";
import { getDb } from "@/lib/db";
import { clearSessionCookie, getSessionToken, setSessionCookie } from "@/lib/session";
import { safe, withUser } from "./safe";

export async function requestCodeAction(email: string): Promise<ActionResult<{ email: string }>> {
  return safe(async () => {
    const db = await getDb();
    await requestLoginCode(db, createMailer(db), email, { address: clientAddress(await headers()) });
    return { email: email.trim().toLowerCase() };
  });
}

export async function verifyCodeAction(
  email: string,
  code: string,
): Promise<ActionResult<{ hasName: boolean }>> {
  return safe(async () => {
    const db = await getDb();
    const user = await verifyLoginCode(db, email, code);
    await setSessionCookie(await createSession(db, user.id));
    return { hasName: Boolean(user.name) };
  });
}

export async function logoutAction(): Promise<ActionResult> {
  return safe(async () => {
    await deleteSession(await getDb(), await getSessionToken());
    await clearSessionCookie();
  });
}

export async function saveNameAction(name: string): Promise<ActionResult> {
  return withUser(async ({ db, user }) => updateProfile(db, user.id, { name }));
}

export async function updateNotificationsAction(
  changes: { remindWeekly?: boolean; notifyAdded?: boolean; notifyRemoved?: boolean; notifyStatus?: boolean },
): Promise<ActionResult> {
  return withUser(async ({ db, user }) => updateProfile(db, user.id, changes));
}
