import type { Db } from "../db/types";
import { interactionSchema } from "../product-event";
import { recordEvent } from "./events";
import { getActiveInvite } from "./invites";
import { requirePermission } from "./lists";

export async function recordInteraction(db: Db, userId: string, input: unknown) {
  const { data } = interactionSchema.safeParse(input);
  if (!data || data.userId !== userId) return;
  const { listId } = data;
  if (data.type === "invite_shared") {
    const active = await getActiveInvite(db, userId, listId);
    if (active?.id !== data.inviteId) return;
    recordEvent({ type: data.type, userId, listId, props: { inviteId: active.id, method: data.method } });
  } else if (data.type === "invite_page_opened") {
    await requirePermission(db, listId, userId, "invite");
    recordEvent({ type: data.type, userId, listId, props: { source: data.source } });
  } else {
    // All non-creator memberships are created through acceptInvite.
    const { role } = await requirePermission(db, listId, userId, "add");
    const joiner = role === "member";
    if (data.type === "add_opened") {
      recordEvent({ type: data.type, userId, listId, props: { entry: data.entry, joiner } });
    } else {
      recordEvent({ type: data.type, userId, listId, props: { last_step: data.last_step, joiner } });
    }
  }
}
