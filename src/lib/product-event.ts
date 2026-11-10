import { z } from "zod";

const actor = { userId: z.uuid(), listId: z.uuid() };
const invite = z.strictObject({ inviteId: z.uuid() });
export const PLACE_METHODS = ["manual", "search", "map", "link"] as const;

/** The complete allowlist. Free-form product content never crosses this boundary. */
export const productEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("want_changed"), ...actor, props: z.strictObject({ placeId: z.uuid(), level: z.enum(["none", "ordinary", "strong"]) }) }),
  z.strictObject({ type: z.literal("session_started"), userId: z.null(), listId: z.null(), props: z.strictObject({}) }),
  z.strictObject({ type: z.literal("list_created"), ...actor, props: z.strictObject({}) }),
  z.strictObject({ type: z.literal("invite_created"), ...actor, props: invite }),
  z.strictObject({ type: z.literal("invite_opened"), userId: z.null(), listId: z.uuid(), props: invite }),
  z.strictObject({ type: z.literal("invite_accepted"), ...actor, props: invite }),
  z.strictObject({ type: z.literal("place_added"), ...actor, props: z.strictObject({ placeId: z.uuid(), method: z.enum(PLACE_METHODS) }) }),
  z.strictObject({ type: z.literal("pick_tapped"), ...actor, props: z.strictObject({ placeId: z.uuid().nullable() }) }),
  z.strictObject({ type: z.literal("visit_recorded"), ...actor, props: z.strictObject({ placeId: z.uuid(), visitId: z.uuid() }) }),
]);
export type ProductEvent = z.infer<typeof productEventSchema>;
