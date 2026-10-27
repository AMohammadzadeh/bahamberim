"use server";

import type { ActionResult } from "@/lib/action-result";
import type { LatLng } from "@/lib/core/geo";
import { resolveMapLink } from "@/lib/core/links";
import type { PlaceResult } from "@/lib/core/search";
import { getPlaceSearch } from "@/lib/search-provider";
import { withUser } from "./safe";

export async function searchPlacesAction(query: string, near?: LatLng): Promise<ActionResult<PlaceResult[]>> {
  return withUser(() => getPlaceSearch().search(query, { near, limit: 8 }));
}

export async function resolveLinkAction(url: string): Promise<ActionResult<LatLng>> {
  return withUser(() => resolveMapLink(url));
}

export async function reverseGeocodeAction(
  lat: number,
  lng: number,
): Promise<ActionResult<{ label: string; city: string | null } | null>> {
  return withUser(() => getPlaceSearch().reverse({ lat, lng }));
}
