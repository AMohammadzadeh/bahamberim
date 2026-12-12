"use server";

import { DomainError } from "@/lib/core/errors";
import { requirePermission } from "@/lib/core/lists";
import { readImport, startImport } from "@/lib/instagram-import";
import { withUser } from "./safe";

export async function instagramAction(listId: string, action: "start" | "check" | "cancel", code: string) {
  return withUser(async ({ db, user }) => {
    if (typeof listId !== "string" || typeof code !== "string" || code.length > 32 ||
        !["start", "check", "cancel"].includes(action)) {
      throw new DomainError("invalid", "درخواست معتبر نیست.");
    }
    await requirePermission(db, listId, user.id, "add");
    if (action === "start") return { status: "waiting" as const, code: startImport(user.id, listId) };
    return readImport(user.id, listId, code, action === "cancel");
  });
}
