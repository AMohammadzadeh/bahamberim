"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DomainError } from "@/lib/core/errors";
import { venueInput } from "@/lib/inbox-contract";
import { beginPairing, disconnect, requireInbox, updateInbox } from "@/lib/core/inbox";
import { organize, transferInput, undoTransfer } from "@/lib/core/transfer";
import { boxApiSettings } from "@/lib/instagram-import";
import { withUser } from "./safe";

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new DomainError("invalid", "درخواست معتبر نیست.");
  return result.data;
}

export async function pairingAction(action: "begin" | "disconnect" | "status") {
  return withUser(async ({ db, user }) => {
    parse(z.enum(["begin", "disconnect", "status"]), action);
    const { linked } = await requireInbox(db, user.id);
    if (action === "disconnect") {
      await disconnect(db, user.id);
      revalidatePath("/profile");
      return { linked: false };
    }
    if (action === "begin" && !linked) {
      if (!boxApiSettings()) throw new DomainError("unavailable", "اتصال به اینستاگرام الان در دسترس نیست.");
      return { linked, code: await beginPairing(db, user.id) };
    }
    return { linked };
  });
}

export async function resolveAction(id: string, venue: z.infer<typeof venueInput> | null) {
  return withUser(async ({ db, user }) => {
    await updateInbox(db, user.id, parse(z.uuid(), id), parse(venueInput.nullable(), venue));
    revalidatePath("/inbox");
  });
}

function refreshLists() {
  revalidatePath("/inbox");
  revalidatePath("/lists");
  revalidatePath("/l/[listId]", "page");
}

export async function organizeAction(input: z.infer<typeof transferInput>) {
  return withUser(async ({ db, user }) => {
    const receipt = await organize(db, user.id, parse(transferInput, input));
    refreshLists();
    return receipt;
  });
}

export async function undoAction(receipt: string) {
  return withUser(async ({ db, user }) => {
    await undoTransfer(db, user.id, parse(z.uuid(), receipt));
    refreshLists();
  });
}
