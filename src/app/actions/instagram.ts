"use server";

import { z } from "zod";
import { DomainError } from "@/lib/core/errors";
import { requirePermission } from "@/lib/core/lists";
import { attribution } from "@/lib/instagram-attribution";
import { importInteraction, readImport, startImport } from "@/lib/instagram-import";
import { withUser } from "./safe";

const listId = z.uuid().brand<"ListId">();
const request = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("start"), listId }),
  z.strictObject({ action: z.enum(["check", "cancel"]), listId, key: z.string().regex(/^[a-f0-9]{64}$/) }),
]);

export async function instagramAction(input: z.input<typeof request>) {
  return withUser(async ({ db, user }) => {
    const parsed = request.safeParse(input);
    if (!parsed.success) throw new DomainError("invalid", "درخواست معتبر نیست.");
    const { listId, action } = parsed.data;
    await requirePermission(db, listId, user.id, "add");
    const destination = { owner: user.id, list: listId };
    if (action === "start") {
      const session = startImport(destination);
      return session ? { status: "started" as const, ...session } : { status: "search" as const };
    }
    return readImport({ ...destination, key: parsed.data.key, cancel: action === "cancel" });
  });
}

const interaction = attribution.extend({ action: z.enum(["shown", "discard"]) });
export async function instagramInteraction(input: z.input<typeof interaction>) {
  return withUser(async ({ db, user }) => {
    const data = interaction.safeParse(input).data;
    if (!data) return;
    if (data.action === "shown") await requirePermission(db, data.list, user.id, "add");
    importInteraction({ owner: user.id, list: data.list, attempt: data.attempt }, data.action);
  });
}
