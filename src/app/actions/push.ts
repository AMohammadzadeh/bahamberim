"use server";

import type { ActionResult } from "@/lib/action-result";
import { type SubscriptionInput, removePushSubscription, savePushSubscription } from "@/lib/core/push";
import { withUser } from "./safe";

export async function savePushSubscriptionAction(input: SubscriptionInput): Promise<ActionResult> {
  return withUser(({ db, user }) => savePushSubscription(db, user.id, input));
}

export async function removePushSubscriptionAction(endpoint: string): Promise<ActionResult> {
  return withUser(({ db, user }) => removePushSubscription(db, user.id, endpoint));
}
