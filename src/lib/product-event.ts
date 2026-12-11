import { z } from "zod";

const actor = { userId: z.uuid(), listId: z.uuid() };
const invite = z.strictObject({ inviteId: z.uuid() });
export const PLACE_METHODS = ["manual", "search", "map", "link"] as const;

const source = z.enum(["list_header", "settings", "first_place_sheet", "empty_seat", "other"]);
const method = z.enum(["share_sheet", "copy", "qr_shown"]);
const entry = z.enum(["tab", "empty_state", "joiner_row", "other"]);
const last_step = z.enum(["search", "search_no_results", "link", "pin", "form"]);
const joiner = z.boolean();

// The actor ID is only a stale-tab guard. Authority always comes from the session.
export const interactionSchema = z.discriminatedUnion("type", [
  z.strictObject({ ...actor, type: z.literal("invite_page_opened"), source }),
  z.strictObject({ ...actor, type: z.literal("invite_shared"), method, ...invite.shape }),
  z.strictObject({ ...actor, type: z.literal("add_opened"), entry }),
  z.strictObject({ ...actor, type: z.literal("add_abandoned"), last_step }),
]);
export type Interaction = z.infer<typeof interactionSchema>;

/** The complete allowlist. Free-form product content never crosses this boundary. */
export const productEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("invite_page_opened"), ...actor, props: z.strictObject({ source }) }),
  z.strictObject({ type: z.literal("invite_shared"), ...actor, props: z.strictObject({ method, ...invite.shape }) }),
  z.strictObject({ type: z.literal("add_opened"), ...actor, props: z.strictObject({ entry, joiner }) }),
  z.strictObject({ type: z.literal("add_abandoned"), ...actor, props: z.strictObject({ last_step, joiner }) }),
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
