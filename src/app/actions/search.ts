"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import type { LatLng } from "@/lib/core/geo";
import { resolveMapLink } from "@/lib/core/links";
import { requirePermission } from "@/lib/core/lists";
import { observeSearch } from "@/lib/instagram-import";
import type { PlaceResult } from "@/lib/core/search";
import { getPlaceSearch } from "@/lib/search-provider";
import { withUser } from "./safe";

const attribution = z.strictObject({ list: z.uuid(), attempt: z.string().regex(/^[a-f0-9]{32}$/) });

export type SearchResult = PlaceResult & { proof?: string };

export async function searchPlacesAction(
  query: string, near?: LatLng, instagram?: z.input<typeof attribution>,
): Promise<ActionResult<SearchResult[]>> {
  return withUser(async ({ db, user }) => {
    let observation: ReturnType<typeof observeSearch>;
    const source = instagram && attribution.safeParse(instagram).data;
    if (source && typeof query === "string" && query.trim().length >= 2 && query.length <= 120) {
      try {
        await requirePermission(db, source.list, user.id, "add");
        observation = observeSearch({ owner: user.id, ...source }, query);
      } catch {
        // A stale or inaccessible import cannot prevent ordinary map search.
      }
    }
    const rows = await getPlaceSearch().search(query, { near, limit: 8 }).catch(error => {
      observation?.failed();
      throw error;
    });
    try {
      const proofs = observation?.results(rows);
      if (proofs) return rows.map((row, i) => ({ ...row, proof: proofs[i] }));
    } catch { /* Measurement is best effort. */ }
    return rows;
  });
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
