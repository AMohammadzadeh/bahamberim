"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import {
  type PlaceInput,
  type PlaceSpot,
  addPlace,
  deletePlace,
  editPlace,
  restorePlace,
  setPlaceLocation,
} from "@/lib/core/places";
import { type VisitInput, editVisit, markVisited, removeVisit, reopenPlace } from "@/lib/core/visits";
import { observeSave } from "@/lib/instagram-import";
import { getPlaceSearch } from "@/lib/search-provider";
import { DomainError } from "@/lib/core/errors";
import { STALE_PAGE, requireProtocol, withUser } from "./safe";

const selectedResult = z.strictObject({
  attempt: z.string().regex(/^[a-f0-9]{32}$/),
  proof: z.string().regex(/^[a-f0-9]{64}$/),
});

export async function addPlaceAction(
  listId: string, input: PlaceInput, protocol?: number, selection?: z.input<typeof selectedResult>,
): Promise<ActionResult<{ placeId: string }>> {
  return withUser(async ({ db, user, mailer, push }) => {
    requireProtocol(protocol);
    const place = await addPlace(db, mailer, user.id, listId, input, new Date(), push);
    if (selection && input.method === "search") {
      try {
        const valid = selectedResult.safeParse(selection).data;
        if (valid) observeSave({ owner: user.id, list: listId, attempt: valid.attempt }, valid.proof,
          { method: "search", name: place.name, lat: place.lat, lng: place.lng });
      } catch { /* A committed save always succeeds even if measurement fails. */ }
    }
    return { placeId: place.id };
  });
}

export async function editPlaceAction(placeId: string, input: PlaceInput, original: PlaceInput, protocol?: number): Promise<ActionResult> {
  return withUser(async ({ db, user }) => {
    requireProtocol(protocol);
    await editPlace(db, user.id, placeId, input, original);
  });
}

export async function deletePlaceAction(placeId: string, protocol?: number): Promise<ActionResult> {
  return withUser(async ({ db, user, mailer, push }) => {
    requireProtocol(protocol);
    await deletePlace(db, user.id, placeId, new Date(), mailer, push);
  });
}

export async function restorePlaceAction(placeId: string, protocol?: number): Promise<ActionResult> {
  return withUser(async ({ db, user }) => {
    requireProtocol(protocol);
    await restorePlace(db, user.id, placeId);
  });
}

export async function setLocationAction(
  placeId: string,
  lat: number,
  lng: number,
  protocol?: number,
  before?: PlaceSpot,
): Promise<ActionResult> {
  return withUser(async ({ db, user }) => {
    requireProtocol(protocol);
    // a pin screen built before #248 sends no starting spot, so its save could not be checked for a newer change
    if (before === undefined) throw new DomainError("conflict", STALE_PAGE);
    // the same lookup the pin screen shows, done here so the stored address always belongs to the stored spot
    await setPlaceLocation(db, user.id, placeId, { lat, lng }, before, (point) => getPlaceSearch().reverse(point));
  });
}

export async function markVisitedAction(placeId: string, input: VisitInput, protocol?: number): Promise<ActionResult> {
  return withUser(async ({ db, user, mailer, push }) => {
    requireProtocol(protocol);
    await markVisited(db, user.id, placeId, input, new Date(), mailer, push);
  });
}

export async function editVisitAction(visitId: string, input: VisitInput, protocol?: number): Promise<ActionResult> {
  return withUser(async ({ db, user, mailer, push }) => {
    requireProtocol(protocol);
    await editVisit(db, user.id, visitId, input, mailer, push);
  });
}

export async function removeVisitAction(visitId: string, protocol?: number): Promise<ActionResult> {
  return withUser(async ({ db, user, mailer, push }) => {
    requireProtocol(protocol);
    await removeVisit(db, user.id, visitId, mailer, push);
  });
}

export async function reopenPlaceAction(placeId: string, protocol?: number): Promise<ActionResult> {
  return withUser(async ({ db, user, mailer, push }) => {
    requireProtocol(protocol);
    await reopenPlace(db, user.id, placeId, mailer, push);
  });
}
