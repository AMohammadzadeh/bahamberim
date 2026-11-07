import { describe, expect, it } from "vitest";
import { requestLoginCode, verifyLoginCode } from "./auth";
import {
  acceptInvite,
  cancelInvites,
  countActiveInvites,
  ensureInvite,
  getActiveInvite,
  getInvitePreview,
  renewInvite,
} from "./invites";
import { deleteList, listMembers, listsForUser } from "./lists";
import { addPlace } from "./places";
import { markVisited } from "./visits";
import { worldWithList } from "./test-helpers";

const DAY = 86_400_000;

async function rejectsWith(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("invite links", () => {
  it("lets a member create a link and shows a preview without signing in", async () => {
    const w = await worldWithList();
    const a = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "ب" });
    await markVisited(w.db, w.ali, a.id, { visitedOn: "2026-01-01" });
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    const preview = await getInvitePreview(w.db, token);
    expect(preview).toMatchObject({
      status: "valid",
      listName: "با سارا",
      inviterName: "علی",
      placeCount: 2,
      doneCount: 1,
    });
    expect(preview.samplePlaces).toHaveLength(2);
  });

  it("reuses the active link instead of making a new one each time", async () => {
    const w = await worldWithList();
    const a = await ensureInvite(w.db, w.ali, w.listId);
    const b = await ensureInvite(w.db, w.ali, w.listId);
    expect(b.token).toBe(a.token);
    expect(await countActiveInvites(w.db, w.listId)).toBe(1);
  });

  it("adds the person as a member and keeps joining idempotent", async () => {
    const w = await worldWithList();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    expect(await acceptInvite(w.db, w.sara, token)).toEqual({ listId: w.listId, joined: true });
    expect(await acceptInvite(w.db, w.sara, token)).toEqual({ listId: w.listId, joined: false });
    expect(await acceptInvite(w.db, w.ali, token)).toEqual({ listId: w.listId, joined: false });
    const members = await listMembers(w.db, w.ali, w.listId);
    expect(members.map((m) => [m.name, m.role])).toEqual([["علی", "creator"], ["سارا", "member"]]);
    expect(await listsForUser(w.db, w.sara)).toHaveLength(1);
  });

  it("works for someone who signs up through the link", async () => {
    const w = await worldWithList();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await requestLoginCode(w.db, w.mailer, "new@example.com", { address: "10.0.0.1" });
    const user = await verifyLoginCode(w.db, "new@example.com", "12345");
    expect(user.isNew).toBe(true);
    await acceptInvite(w.db, user.id, token);
    expect(await listsForUser(w.db, user.id)).toHaveLength(1);
  });

  it("rejects an expired link", async () => {
    const w = await worldWithList();
    const t0 = new Date("2026-01-01T10:00:00Z");
    const { token } = await ensureInvite(w.db, w.ali, w.listId, t0);
    const later = new Date(t0.getTime() + 8 * DAY);
    expect((await getInvitePreview(w.db, token, { now: later })).status).toBe("expired");
    await rejectsWith(acceptInvite(w.db, w.sara, token, later), "expired");
    expect(await listsForUser(w.db, w.sara)).toEqual([]);
  });

  it("starts a new link when the last one has expired", async () => {
    const w = await worldWithList();
    const t0 = new Date("2026-01-01T10:00:00Z");
    const old = await ensureInvite(w.db, w.ali, w.listId, t0);
    const fresh = await ensureInvite(w.db, w.ali, w.listId, new Date(t0.getTime() + 8 * DAY));
    expect(fresh.token).not.toBe(old.token);
  });

  it("invalidates the old link when a new one is made, and when links are cancelled", async () => {
    const w = await worldWithList();
    const first = await ensureInvite(w.db, w.ali, w.listId);
    const second = await renewInvite(w.db, w.ali, w.listId);
    expect(second.token).not.toBe(first.token);
    expect((await getInvitePreview(w.db, first.token)).status).toBe("cancelled");
    await rejectsWith(acceptInvite(w.db, w.sara, first.token), "not_found");
    await acceptInvite(w.db, w.sara, second.token);

    await cancelInvites(w.db, w.ali, w.listId);
    expect((await getInvitePreview(w.db, second.token)).status).toBe("cancelled");
    expect(await countActiveInvites(w.db, w.listId)).toBe(0);
  });

  it("gives nothing away for unknown tokens or deleted lists", async () => {
    const w = await worldWithList();
    expect(await getInvitePreview(w.db, "unknown")).toEqual({ status: "not_found" });
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await deleteList(w.db, w.ali, w.listId);
    expect(await getInvitePreview(w.db, token)).toEqual({ status: "not_found" });
  });
});

describe("looking at the current link", () => {
  it("shows the active link without creating one, and nothing after it is cancelled", async () => {
    const w = await worldWithList();
    expect(await getActiveInvite(w.db, w.ali, w.listId)).toBeNull();
    expect(await countActiveInvites(w.db, w.listId)).toBe(0);
    const made = await ensureInvite(w.db, w.ali, w.listId);
    expect((await getActiveInvite(w.db, w.ali, w.listId))?.token).toBe(made.token);
    await cancelInvites(w.db, w.ali, w.listId);
    expect(await getActiveInvite(w.db, w.ali, w.listId)).toBeNull();
    await rejectsWith(getActiveInvite(w.db, w.eve, w.listId), "not_found");
  });
});
