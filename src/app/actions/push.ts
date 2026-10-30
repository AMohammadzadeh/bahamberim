"use server";

import type { ActionResult } from "@/lib/action-result";
import { DomainError } from "@/lib/core/errors";
import { type PushResult, type SubscriptionInput, removePushSubscription, savePushSubscription, sendPushToUser } from "@/lib/core/push";
import { createPushSender, pushConfigured } from "@/lib/push-sender";
import { withUser } from "./safe";

export async function savePushSubscriptionAction(input: SubscriptionInput): Promise<ActionResult> {
  return withUser(({ db, user }) => savePushSubscription(db, user.id, input));
}

export async function removePushSubscriptionAction(endpoint: string): Promise<ActionResult> {
  return withUser(({ db, user }) => removePushSubscription(db, user.id, endpoint));
}

/** The test button: one notification to each of the person's phones, with what each push service answered. */
export async function sendTestPushAction(): Promise<ActionResult<PushResult[]>> {
  return withUser(async ({ db, user }) => {
    if (!pushConfigured()) throw new DomainError("invalid", "اعلان روی گوشی هنوز روی سرور تنظیم نشده.");
    return sendPushToUser(db, createPushSender(), user.id, {
      title: "باهم بریم",
      body: "این یه اعلان آزمایشیه. اگه می‌بینیش، اعلان روی گوشی کار می‌کنه.",
      url: "/profile",
    });
  });
}
