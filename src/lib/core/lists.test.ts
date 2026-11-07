import { describe, expect, it } from "vitest";
import { memberships } from "../db/schema";
import { acceptInvite, ensureInvite } from "./invites";
import {
  createList,
  deleteList,
  listMembers,
  listsForUser,
  removeMember,
  renameList,
  requireMember,
  updatePermissions,
} from "./lists";
import { addPlace } from "./places";
import { listTypesFor } from "./types";
import { newWorld, worldWithList } from "./test-helpers";

async function rejectsWith(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("lists", () => {
  it("creates a list with the three starting types and the creator as first member", async () => {
    const w = await newWorld();
    const id = await createList(w.db, w.ali, { name: "  با سارا  ", audience: "partner" });
    const types = await listTypesFor(w.db, w.ali, id);
    expect(types.map((t) => t.name)).toEqual(["رستوران", "کافه", "دیدنی"]);
    const members = await listMembers(w.db, w.ali, id);
    expect(members).toMatchObject([{ userId: w.ali, role: "creator" }]);
    expect((await listsForUser(w.db, w.ali))[0]).toMatchObject({ name: "با سارا", role: "creator" });
  });

  it("rejects an empty name", async () => {
    const w = await newWorld();
    await rejectsWith(createList(w.db, w.ali, { name: "  " }), "invalid");
  });

  it("only shows a list to its members", async () => {
    const w = await worldWithList();
    expect(await listsForUser(w.db, w.eve)).toEqual([]);
    await rejectsWith(requireMember(w.db, w.listId, w.eve), "not_found");
    await rejectsWith(listMembers(w.db, w.eve, w.listId), "not_found");
    await rejectsWith(listTypesFor(w.db, w.eve, w.listId), "not_found");
  });

  it("counts places and visited places per list", async () => {
    const w = await worldWithList();
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "ب" });
    const [summary] = await listsForUser(w.db, w.ali);
    expect(summary).toMatchObject({ placeCount: 2, doneCount: 0, memberCount: 1 });
  });

  it("lets only the creator rename and delete", async () => {
    const w = await worldWithList();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await acceptInvite(w.db, w.sara, token);
    await rejectsWith(renameList(w.db, w.sara, w.listId, "x"), "forbidden");
    await rejectsWith(deleteList(w.db, w.sara, w.listId), "forbidden");
    await renameList(w.db, w.ali, w.listId, "با سارا ❤");
    await deleteList(w.db, w.ali, w.listId);
    expect(await listsForUser(w.db, w.ali)).toEqual([]);
    await rejectsWith(requireMember(w.db, w.listId, w.ali), "not_found");
  });
});

describe("members", () => {
  it("lets the creator remove a member, who then loses access", async () => {
    const w = await worldWithList();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await acceptInvite(w.db, w.sara, token);
    await rejectsWith(removeMember(w.db, w.sara, w.listId, w.ali), "forbidden");
    await removeMember(w.db, w.ali, w.listId, w.sara);
    await rejectsWith(requireMember(w.db, w.listId, w.sara), "not_found");
  });

  it("lets a member leave but never removes the creator", async () => {
    const w = await worldWithList();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await acceptInvite(w.db, w.sara, token);
    await rejectsWith(removeMember(w.db, w.ali, w.listId, w.ali), "invalid");
    await removeMember(w.db, w.sara, w.listId, w.sara);
    const rows = await w.db.select().from(memberships);
    expect(rows).toHaveLength(1);
  });
});

describe("permissions", () => {
  async function withSara() {
    const w = await worldWithList();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await acceptInvite(w.db, w.sara, token);
    return w;
  }

  it("uses the defaults: members add, edit and mark visited; only the creator deletes and invites", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.sara, w.listId, { name: "کافه" });
    const { deletePlace, editPlace } = await import("./places");
    const { markVisited } = await import("./visits");
    await editPlace(w.db, w.sara, place.id, { name: "کافه‌ی جدید" }, place);
    await markVisited(w.db, w.sara, place.id, { visitedOn: "2026-01-01" });
    await rejectsWith(deletePlace(w.db, w.sara, place.id), "forbidden");
    await rejectsWith(ensureInvite(w.db, w.sara, w.listId), "forbidden");
  });

  it("applies a changed rule immediately", async () => {
    const w = await withSara();
    await updatePermissions(w.db, w.ali, w.listId, { add: "creator", invite: "all", delete: "all" });
    await rejectsWith(addPlace(w.db, w.mailer, w.sara, w.listId, { name: "x" }), "forbidden");
    await ensureInvite(w.db, w.sara, w.listId);
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "x" });
    const { deletePlace } = await import("./places");
    await deletePlace(w.db, w.sara, place.id);
  });

  it("lets delete be switched off for everyone", async () => {
    const w = await withSara();
    await updatePermissions(w.db, w.ali, w.listId, { delete: "none" });
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "x" });
    const { deletePlace } = await import("./places");
    await rejectsWith(deletePlace(w.db, w.ali, place.id), "forbidden");
    await rejectsWith(deletePlace(w.db, w.sara, place.id), "forbidden");
  });

  it("only lets the creator change the rules, and rejects invalid values", async () => {
    const w = await withSara();
    await rejectsWith(updatePermissions(w.db, w.sara, w.listId, { add: "all" }), "forbidden");
    await rejectsWith(updatePermissions(w.db, w.ali, w.listId, { add: "none" }), "invalid");
  });

  it("keeps outsiders out of every action", async () => {
    const w = await worldWithList();
    await rejectsWith(addPlace(w.db, w.mailer, w.eve, w.listId, { name: "x" }), "not_found");
    await rejectsWith(ensureInvite(w.db, w.eve, w.listId), "not_found");
    await rejectsWith(updatePermissions(w.db, w.eve, w.listId, { add: "all" }), "not_found");
  });
});
