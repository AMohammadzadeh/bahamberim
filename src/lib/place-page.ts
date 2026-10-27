import { notFound } from "next/navigation";
import type { SessionUser } from "./core/auth";
import { DomainError } from "./core/errors";
import { type PlaceDetails, getPlaceDetails } from "./core/places";
import { getDb } from "./db";
import type { Db } from "./db/types";
import { requireUser } from "./session";

/** For place pages: the person and the place with everything shown about it; non-members get a 404. */
export async function loadPlacePage(placeId: string): Promise<{ user: SessionUser; db: Db; details: PlaceDetails }> {
  const user = await requireUser();
  const db = await getDb();
  try {
    return { user, db, details: await getPlaceDetails(db, user.id, placeId) };
  } catch (error) {
    if (error instanceof DomainError && error.code === "not_found") notFound();
    throw error;
  }
}
