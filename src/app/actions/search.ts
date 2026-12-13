"use server";

import type { z } from "zod";
import { attribution } from "@/lib/instagram-attribution";
import { DomainError } from "@/lib/core/errors";
import { logger } from "@/lib/logger";
import type { ActionResult } from "@/lib/action-result";
import type { LatLng } from "@/lib/core/geo";
import { resolveMapLink } from "@/lib/core/links";
import { requirePermission } from "@/lib/core/lists";
import { observeSearch } from "@/lib/instagram-import";
import type { PlaceResult } from "@/lib/core/search";
import { getPlaceSearch } from "@/lib/search-provider";
import { withUser } from "./safe";

export type SearchResult = PlaceResult & { proof?: string };

export async function searchPlacesAction(
  query: string, near?: LatLng, instagram?: z.input<typeof attribution>,
): Promise<ActionResult<SearchResult[]> & { receipt?: string }> {
  let receipt: string | undefined;
  const result = await withUser(async ({ db, user }) => {
    const source = instagram && attribution.safeParse(instagram).data;
    const search = getPlaceSearch().search(query, { near, limit: 8 });
    if (!source || typeof query !== "string" || query.trim().length < 2 || query.length > 120) return search;

    // Run alongside the map request. Slow or unavailable permission checks lose attribution.
    const allowed = requirePermission(db, source.list, user.id, "add").then(() => true, error => {
      if (!(error instanceof DomainError)) logger.warn("Instagram permission check unavailable");
      return false;
    });
    const check = Promise.race([allowed, new Promise<boolean>(resolve => setTimeout(() => resolve(false), 80))])
      .then(ok => ok ? observeSearch({ owner: user.id, ...source }, query) : undefined)
      .catch(() => { logger.warn("Instagram measurement skipped"); return undefined; });
    const [rows, observation] = await Promise.all([search, check]).catch(async error => {
      receipt = (await check)?.failed();
      throw error;
    });
    try {
      if (!rows.length) receipt = observation?.empty();
      const proofs = observation?.results(rows);
      if (proofs) return rows.map((row, i) => ({ ...row, proof: proofs[i] }));
    } catch { logger.warn("Instagram result measurement skipped"); }
    return rows;
  });
  return receipt ? { ...result, receipt } : result;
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
