import { createHmac, randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { formCoordinate } from "./format";
import type { PlaceResult } from "./core/search";
import type { Db } from "./db/types";
import { instagramCounts } from "./db/schema";

export const ruleVersion = 1;
const metrics = [
  "attempts", "post", "reel", "multiple", "suggestions", "missingTitle", "ambiguous", "empty",
  "returned", "shown", "searched", "unchanged", "formatting", "edited", "manual",
  "mapFailed", "noResults", "saved", "savedUnchanged", "savedFormatting", "savedEdited", "savedManual",
] as const;
export type Metric = typeof metrics[number];
type Comparison = "unchanged" | "formatting" | "edited" | "manual";

export async function addCounts(db: Db, keys: Metric[]) {
  const valid = metrics.filter(key => keys.includes(key));
  if (!valid.length) return;
  await db.insert(instagramCounts).values(valid.map(metric => ({ version: ruleVersion, metric, total: 1 })))
    .onConflictDoUpdate({
      target: [instagramCounts.version, instagramCounts.metric],
      set: { total: sql`${instagramCounts.total} + 1` },
    });
}

export async function importReport(db: Db) {
  const versions = new Map<number, Record<Metric, number>>();
  for (const { version, metric, total } of await db.select().from(instagramCounts)) {
    const key = metrics.find(m => m === metric);
    if (!key) continue;
    const counts = versions.get(version) ?? Object.fromEntries(metrics.map(m => [m, 0])) as Record<Metric, number>;
    counts[key] = total;
    versions.set(version, counts);
  }
  return Array.from(versions, ([version, counts]) => ({
    version, ...counts, coverage: counts.attempts ? counts.suggestions / counts.attempts : null,
    noObservedSave: Math.max(0, counts.attempts - counts.saved),
  })).sort((a, b) => a.version - b.version);
}

function normalized(text: string) {
  return text.normalize("NFKD").toLowerCase().replace(/ك/g, "ک").replace(/[يى]/g, "ی")
    .replace(/[\p{P}\p{M}\p{Cf}\u0640\s]/gu, "");
}

function compare(original: string, submitted: string): Comparison {
  if (!original) return "manual";
  if (original === submitted) return "unchanged";
  return normalized(original) === normalized(submitted) ? "formatting" : "edited";
}

// A single insertion, deletion, substitution or transposition is weak evidence.
function materiallyDifferent(a: string, b: string) {
  const x = normalized(a), y = normalized(b);
  let i = 0;
  while (i < x.length && x[i] === y[i]) i++;
  if (i === x.length && i === y.length) return false;
  return x.slice(i + 1) !== y.slice(i) && x.slice(i) !== y.slice(i + 1) &&
    x.slice(i + 1) !== y.slice(i + 1) &&
    !(x[i] === y[i + 1] && x[i + 1] === y[i] && x.slice(i + 2) === y.slice(i + 2));
}

type Spot = Pick<PlaceResult, "lat" | "lng" | "name">;
function ticket(secret: Buffer, spot: Spot) {
  // Match the precision of the existing map-result form. No result or coordinate history.
  return createHmac("sha256", secret)
    .update(JSON.stringify([spot.name.trim(), formCoordinate(spot.lat), formCoordinate(spot.lng)])).digest("hex");
}

export function observeImport({ query, source, extraction, count }: {
  query: string;
  source: "post" | "reel" | "multiple";
  extraction: "suggestion" | "empty" | "missingTitle" | "ambiguous";
  count: (keys: Metric[]) => void;
}) {
  const recorded = new Set<Metric>();
  function once(...keys: Metric[]) {
    const fresh = keys.filter(key => !recorded.has(key));
    if (!fresh.length) return;
    fresh.forEach(key => recorded.add(key));
    count(fresh);
  }
  once("attempts", source, extraction === "suggestion" ? "suggestions" : extraction);
  let pending: { receipt: string; metric: "mapFailed" | "noResults" } | undefined;
  let active: { secret: Buffer; change: Comparison; possibleMismatch: boolean } | undefined;
  return {
    returned() { once("returned"); },
    shown() { if (query && recorded.has("returned")) once("shown"); },
    completed() { return recorded.has("saved"); },
    acknowledge(receipt: string) {
      if (!pending || receipt !== pending.receipt || recorded.has("saved")) return;
      once(pending.metric);
      pending = undefined;
    },
    search(submitted: string) {
      pending = undefined;
      const change = compare(query, submitted);
      if (!recorded.has("searched")) once("searched", change);
      const current = { secret: randomBytes(32), change, possibleMismatch: change === "edited" && materiallyDifferent(query, submitted) };
      active = current;
      // Wait until the client accepts this response. The next query may still be queued.
      function offer(metric: "mapFailed" | "noResults") {
        if (current !== active || recorded.has("saved")) return;
        pending = { metric, receipt: randomBytes(16).toString("hex") };
        return pending.receipt;
      }
      return {
        failed: () => offer("mapFailed"),
        empty: () => offer("noResults"),
        results(rows: Spot[]) {
          if (current !== active || recorded.has("saved")) return;
          return rows.map(spot => ticket(current.secret, spot));
        },
      };
    },
    save(proof: string, input: { method?: string; name: string; lat?: number | null; lng?: number | null }) {
      if (!active || recorded.has("saved") || input.method !== "search" || input.lat == null || input.lng == null ||
          ticket(active.secret, { name: input.name, lat: input.lat, lng: input.lng }) !== proof) return;
      const { change, possibleMismatch } = active;
      active = undefined;
      const byChange = { unchanged: "savedUnchanged", formatting: "savedFormatting", edited: "savedEdited", manual: "savedManual" } as const;
      once("saved", byChange[change]);
      if (change === "manual") return "miss" as const;
      if (possibleMismatch) return "mismatch" as const;
    },
  };
}
