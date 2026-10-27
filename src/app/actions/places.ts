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
import { withUser } from "./safe";

export async function addPlaceAction(listId: string, input: PlaceInput): Promise<ActionResult<{ placeId: string }>> {
  return withUser(async ({ db, user, mailer }) => ({ placeId: (await addPlace(db, mailer, user.id, listId, input)).id }));
}

export async function editPlaceAction(placeId: string, input: PlaceInput): Promise<ActionResult> {
  return withUser(({ db, user }) => editPlace(db, user.id, placeId, input));
}

export async function deletePlaceAction(placeId: string): Promise<ActionResult> {
  return withUser(({ db, user }) => deletePlace(db, user.id, placeId));
}

export async function restorePlaceAction(placeId: string): Promise<ActionResult> {
  return withUser(({ db, user }) => restorePlace(db, user.id, placeId));
}

export async function setLocationAction(placeId: string, lat: number, lng: number): Promise<ActionResult> {
  return withUser(({ db, user }) => setPlaceLocation(db, user.id, placeId, { lat, lng }));
}

export async function markVisitedAction(placeId: string, input: VisitInput): Promise<ActionResult> {
  return withUser(async ({ db, user }) => {
    await markVisited(db, user.id, placeId, input);
  });
}

export async function editVisitAction(visitId: string, input: VisitInput): Promise<ActionResult> {
  return withUser(({ db, user }) => editVisit(db, user.id, visitId, input));
}

export async function removeVisitAction(visitId: string): Promise<ActionResult> {
  return withUser(({ db, user }) => removeVisit(db, user.id, visitId));
}

export async function reopenPlaceAction(placeId: string): Promise<ActionResult> {
  return withUser(({ db, user }) => reopenPlace(db, user.id, placeId));
}
