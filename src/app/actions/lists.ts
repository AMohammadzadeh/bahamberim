"use server";

import type { ActionResult } from "@/lib/action-result";
import type { PermissionKey, PermissionValue } from "@/lib/db/schema";
import { acceptInvite, cancelInvites, ensureInvite, renewInvite } from "@/lib/core/invites";
import {
  createList,
  deleteList,
  removeMember,
  renameList,
  updatePermissions,
} from "@/lib/core/lists";
import { addType, deleteType, renameType, reorderTypes, type TypeIcon } from "@/lib/core/types";
import { trackServerEvent } from "@/lib/analytics/server";
import { withUser } from "./safe";

export async function createListAction(input: {
  name: string;
  types: { name: string; icon?: string }[];
}): Promise<ActionResult<{ listId: string }>> {
  return withUser(async ({ db, user }) => {
    const listId = await createList(db, user.id, input);
    await trackServerEvent("list_created");
    return { listId };
  });
}

export async function renameListAction(listId: string, name: string): Promise<ActionResult> {
  return withUser(({ db, user }) => renameList(db, user.id, listId, name));
}

export async function deleteListAction(listId: string): Promise<ActionResult> {
  return withUser(({ db, user }) => deleteList(db, user.id, listId));
}

export async function updatePermissionAction(
  listId: string,
  key: PermissionKey,
  value: PermissionValue,
): Promise<ActionResult> {
  return withUser(({ db, user }) => updatePermissions(db, user.id, listId, { [key]: value }));
}

export async function removeMemberAction(listId: string, memberId: string): Promise<ActionResult> {
  return withUser(({ db, user }) => removeMember(db, user.id, listId, memberId));
}

export async function ensureInviteAction(listId: string): Promise<ActionResult<{ token: string }>> {
  return withUser(async ({ db, user }) => ({ token: (await ensureInvite(db, user.id, listId)).token }));
}

export async function renewInviteAction(listId: string): Promise<ActionResult<{ token: string }>> {
  return withUser(async ({ db, user }) => ({ token: (await renewInvite(db, user.id, listId)).token }));
}

export async function cancelInviteAction(listId: string): Promise<ActionResult> {
  return withUser(({ db, user }) => cancelInvites(db, user.id, listId));
}

export async function joinInviteAction(token: string): Promise<ActionResult<{ listId: string }>> {
  return withUser(async ({ db, user }) => {
    const { listId, joined } = await acceptInvite(db, user.id, token);
    if (joined) await trackServerEvent("invite_accepted");
    return { listId };
  });
}

export async function addTypeAction(listId: string, name: string, icon?: TypeIcon): Promise<ActionResult<{ typeId: string }>> {
  return withUser(async ({ db, user }) => ({ typeId: await addType(db, user.id, listId, { name, icon }) }));
}

export async function renameTypeAction(listId: string, typeId: string, name: string): Promise<ActionResult> {
  return withUser(({ db, user }) => renameType(db, user.id, listId, typeId, name));
}

export async function deleteTypeAction(listId: string, typeId: string): Promise<ActionResult> {
  return withUser(({ db, user }) => deleteType(db, user.id, listId, typeId));
}

export async function reorderTypesAction(listId: string, orderedIds: string[]): Promise<ActionResult> {
  return withUser(({ db, user }) => reorderTypes(db, user.id, listId, orderedIds));
}
