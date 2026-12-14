import { expect, it } from "vitest";
import { worldWithList } from "./test-helpers";
import { acceptInvite, ensureInvite } from "./invites";
import { createList, updatePermissions } from "./lists";
import { addPlace, editPlace, getPlaceDetails, listPlaces } from "./places";
import { invite, setPilot } from "./inbox";
import { organize, undoTransfer } from "./transfer";

it("moves a venue without its private note and reverses the move only once", async () => {
  const { db, ali, sara, mailer, listId } = await worldWithList();
  const other = await createList(db, ali, { name: "سفر" });
  const place = await addPlace(db, mailer, ali, listId, { name: "کافه نور", note: "خصوصی" });
  const command = { from: "place", ids: [place.id], to: other, mode: "move" } as const;
  await setPilot(db, true);
  await invite(db, ali, true);
  await expect(organize(db, sara, command)).rejects.toMatchObject({code: "forbidden"});
  const receipt = await organize(db, ali, command);
  expect(await listPlaces(db, ali, listId)).toHaveLength(0);
  expect(await listPlaces(db, ali, other)).toMatchObject([{name: place.name, note: null}]);
  await expect(undoTransfer(db, sara, receipt)).rejects.toThrow();
  await undoTransfer(db, ali, receipt);
  expect((await getPlaceDetails(db, ali, place.id)).place.note).toBe("خصوصی");
  expect(await listPlaces(db, ali, other)).toHaveLength(0);
  await expect(undoTransfer(db, ali, receipt)).rejects.toThrow();
});


it("allows a member to copy, respects both lists’ permissions and rejects duplicate or destructive undo", async () => {
  const { db, ali, sara, mailer, listId } = await worldWithList();
  const { token } = await ensureInvite(db, ali, listId);
  await acceptInvite(db, sara, token);
  const target = await createList(db, sara, { name: "آخر هفته" });
  await setPilot(db, true);
  await invite(db, sara, true);
  const place = await addPlace(db, mailer, ali, listId, { name: "برج آزادی" });
  const copy = { from: "place", ids: [place.id], to: target, mode: "copy" } as const;
  await expect(organize(db, sara, {...copy, mode: "move"})).rejects.toMatchObject({ code: "forbidden" });
  const receipt = await organize(db, sara, copy);
  await expect(organize(db, sara, copy)).rejects.toMatchObject({ code: "conflict" });
  const [added] = await listPlaces(db, sara, target);
  await updatePermissions(db, ali, listId, { add: "creator" });
  await expect(organize(db, sara, {...copy, ids: [added.id], to: listId})).rejects.toMatchObject({ code: "forbidden" });
  await editPlace(db, sara, added.id, {name: "تازه"}, {name: place.name});
  await expect(undoTransfer(db, sara, receipt)).rejects.toMatchObject({ code: "conflict" });
  expect(await listPlaces(db, sara, target)).toMatchObject([{ name: "تازه" }]);
});
