import { notFound } from "next/navigation";
import { DomainError } from "./core/errors";
import { listScale } from "./type-colors";
import { type ListAccess, requireMember } from "./core/lists";
import { getDb } from "./db";
import type { Db } from "./db/types";
import { requireUser } from "./session";
import type { SessionUser } from "./core/auth";

/** For list pages: the person, the database and their access. A non-member gets a plain 404. */
export async function loadList(listId: string): Promise<{ user: SessionUser; db: Db; access: ListAccess }> {
  const user = await requireUser();
  const db = await getDb();
  try {
    return { user, db, access: await requireMember(db, listId, user.id) };
  } catch (error) {
    if (error instanceof DomainError && error.code === "not_found") notFound();
    throw error;
  }
}

/** Turns "this page needs something that isn't there" into a 404 instead of a crash. */
export async function orNotFound<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    if (error instanceof DomainError && (error.code === "not_found" || error.code === "forbidden")) notFound();
    throw error;
  }
}

/** Send only the current member's naming options to the editor on either screen. */
export function listNameProps({
  access, userId, members, headings,
}: {
  access: ListAccess;
  userId: string;
  members: readonly { userId: string; name: string | null }[];
  headings: readonly { id: string }[];
}) {
  const otherName = members.length === 2 ? members.find((m) => m.userId !== userId)?.name : null;
  const index = headings.findIndex((heading) => heading.id === access.list.id);
  return {
    listId: access.list.id,
    sharedName: access.list.name,
    personalName: access.personalName,
    suggestion: otherName ? `با ${otherName}` : null,
    scale: listScale(Math.max(0, index)),
  };
}
