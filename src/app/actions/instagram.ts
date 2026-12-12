"use server";

import { z } from "zod";
import { DomainError } from "@/lib/core/errors";
import { requirePermission } from "@/lib/core/lists";
import { readImport, startImport } from "@/lib/instagram-import";
import { withUser } from "./safe";

const request = z.object({
  listId: z.uuid().brand<"ListId">(),
  action: z.enum(["start", "check", "cancel"]),
  key: z.string().max(64),
});

export async function instagramAction(input: z.input<typeof request>) {
  return withUser(async ({ db, user }) => {
    const parsed = request.safeParse(input);
    if (!parsed.success) throw new DomainError("invalid", "درخواست معتبر نیست.");
    const { listId, action, key } = parsed.data;
    await requirePermission(db, listId, user.id, "add");
    const destination = { owner: user.id, list: listId };
    if (action === "start") return { status: "started" as const, ...startImport(destination) };
    return readImport({ ...destination, key, cancel: action === "cancel" });
  });
}
