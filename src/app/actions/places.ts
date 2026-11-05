"use server";

import type { ActionResult } from "@/lib/action-result";
import {
  type PlaceInput,
  addPlace,
  deletePlace,
  editPlace,
  restorePlace,
  setPlaceLocation,
} from "@/lib/core/places";
import { type VisitInput, editVisit, markVisited, removeVisit, reopenPlace } from "@/lib/core/visits";
import type { PlaceMethod } from "@/lib/analytics/events";
import { trackServerEvent } from "@/lib/analytics/server";
import { withUser } from "./safe";

export async function addPlaceAction(listId: string, input: PlaceInput, method: PlaceMethod): Promise<ActionResult<{ placeId: string }>> {
  return withUser(async ({ db, user, mailer, push }) => {
    const placeId = (await addPlace(db, mailer, user.id, listId, input, new Date(), push)).id;
    await trackServerEvent("place_added", { method });
    return { placeId };
  });
}

export async function editPlaceAction(placeId: string, input: PlaceInput): Promise<ActionResult> {
  return withUser(({ db, user }) => editPlace(db, user.id, placeId, input));
}

export async function deletePlaceAction(placeId: string): Promise<ActionResult> {
  return withUser(({ db, user, mailer, push }) => deletePlace(db, user.id, placeId, new Date(), mailer, push));
}

export async function restorePlaceAction(placeId: string): Promise<ActionResult> {
  return withUser(({ db, user }) => restorePlace(db, user.id, placeId));
}

export async function setLocationAction(placeId: string, lat: number, lng: number): Promise<ActionResult> {
  return withUser(({ db, user }) => setPlaceLocation(db, user.id, placeId, { lat, lng }));
}

export async function markVisitedAction(placeId: string, input: VisitInput): Promise<ActionResult> {
  return withUser(async ({ db, user, mailer, push }) => {
    await markVisited(db, user.id, placeId, input, new Date(), mailer, push);
    await trackServerEvent("visit_recorded");
  });
}

export async function editVisitAction(visitId: string, input: VisitInput): Promise<ActionResult> {
  return withUser(({ db, user, mailer, push }) => editVisit(db, user.id, visitId, input, mailer, push));
}

export async function removeVisitAction(visitId: string): Promise<ActionResult> {
  return withUser(({ db, user, mailer, push }) => removeVisit(db, user.id, visitId, mailer, push));
}

export async function reopenPlaceAction(placeId: string): Promise<ActionResult> {
  return withUser(({ db, user, mailer, push }) => reopenPlace(db, user.id, placeId, mailer, push));
}
