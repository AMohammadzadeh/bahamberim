import { z } from "zod";

// Only the trusted import adapter supplies these facts. Never accept them from a form.
const facts = z.strictObject({
  id: z.string().min(1), owner: z.string().min(1), list: z.string().min(1),
  started: z.int().nonnegative(), expires: z.int().positive(),
  version: z.int().positive(), mode: z.enum(["off", "aggregate", "review"]), paired: z.boolean(),
  attachment: z.enum(["reel", "post"]),
  extraction: z.enum(["suggestion", "empty", "ambiguous", "metadata_missing", "provider_failed"]),
  fields: z.strictObject({ caption: z.boolean(), page: z.boolean(), bio: z.boolean(), category: z.boolean() }),
});
type Facts = z.infer<typeof facts>;
type Actor = { owner: string; list: string; canAdd: boolean; now: number };
type Outcome = "unknown" | "correct" | "wrong_venue" | "wrong_branch" | "confirmed_miss" | "no_single_venue" | "missing_metadata" | "provider_failure";
type Attempt = Readonly<Facts & { outcome: Outcome; mapFailure: boolean; noMapResults: boolean }>;

export function startFeedback(input: Facts): Attempt | null {
  const result = facts.safeParse(input);
  if (!result.success || !result.data.paired || result.data.mode === "off" || result.data.expires <= result.data.started) return null;
  return { ...result.data, outcome: "unknown", mapFailure: false, noMapResults: false };
}

const answer = z.strictObject({ attemptId: z.string(), verdict: z.enum(["same", "wrong", "branch", "venue", "no_single_venue"]) });

function classify(extraction: Facts["extraction"], verdict: z.infer<typeof answer>["verdict"]): Outcome {
  if (verdict === "no_single_venue") return verdict;
  if (extraction === "suggestion") {
    if (verdict === "same") return "correct";
    if (verdict === "wrong") return "wrong_venue";
    if (verdict === "branch") return "wrong_branch";
    return "unknown";
  }
  if (verdict !== "venue") return "unknown";
  if (extraction === "provider_failed") return "provider_failure";
  if (extraction === "metadata_missing") return "missing_metadata";
  return "confirmed_miss";
}

export function submitFeedback(attempt: Attempt | null, actor: Actor, input: unknown): Attempt | null {
  if (!attempt || attempt.outcome !== "unknown" || !actor.canAdd ||
      actor.owner !== attempt.owner || actor.list !== attempt.list ||
      !(actor.now >= attempt.started && actor.now < attempt.expires)) return attempt;
  const result = answer.safeParse(input);
  if (!result.success || result.data.attemptId !== attempt.id) return attempt;
  return { ...attempt, outcome: classify(attempt.extraction, result.data.verdict) };
}

type ReviewCheck = {
  attemptId: string;
  mode: Facts["mode"];
  consent: "granted" | "withdrawn" | "absent";
  visibility: "public" | "private" | "unknown";
  correctionVerified: boolean;
  now: number;
};

const reviewWindow = 30 * 24 * 60 * 60_000;

// Recheck current server evidence at intake and on each subsequent access.
// The review queue needs no owner, list, search text or content in this decision.
export function eligibleForReview(
  attempt: Pick<Attempt, "id" | "started" | "mode" | "outcome"> | null,
  check: ReviewCheck,
): boolean {
  return attempt !== null && attempt.id === check.attemptId &&
    attempt.mode === "review" && check.mode === "review" &&
    check.consent === "granted" && check.visibility === "public" && check.correctionVerified === true &&
    check.now >= attempt.started && check.now < attempt.started + reviewWindow &&
    (attempt.outcome === "wrong_venue" || attempt.outcome === "wrong_branch" || attempt.outcome === "confirmed_miss");
}

export function noteMapResult(attempt: Attempt | null, result: "failed" | "empty"): Attempt | null {
  if (!attempt) return null;
  return result === "failed" ? { ...attempt, mapFailure: true } : { ...attempt, noMapResults: true };
}

function counters(version: number) {
  return {
    version, attempts: 0, mapFailures: 0, noMapResults: 0,
    attachments: { post: 0, reel: 0 },
    fields: { caption: 0, page: 0, bio: 0, category: 0 },
    extraction: { suggestion: 0, empty: 0, ambiguous: 0, metadata_missing: 0, provider_failed: 0 },
    outcomes: {
      unknown: 0, correct: 0, wrong_venue: 0, wrong_branch: 0, no_single_venue: 0,
      confirmed_miss: 0, missing_metadata: 0, provider_failure: 0,
    },
  };
}

// A replay or a stale poll must never erase the first accepted decision.
function uniqueAttempts(rows: Iterable<Attempt | null>) {
  const unique = new Map<string, Attempt>();
  for (const row of rows) {
    if (!row) continue;
    const prior = unique.get(row.id);
    if (!prior) {
      unique.set(row.id, row);
    } else if (prior.owner === row.owner && prior.list === row.list &&
               prior.started === row.started && prior.expires === row.expires &&
               prior.version === row.version && prior.extraction === row.extraction &&
               prior.attachment === row.attachment && prior.mode === row.mode) {
      unique.set(row.id, {
        ...prior, outcome: prior.outcome === "unknown" ? row.outcome : prior.outcome,
        mapFailure: prior.mapFailure || row.mapFailure,
        noMapResults: prior.noMapResults || row.noMapResults,
      });
    }
  }
  return unique.values();
}

// Only fixed counters and a rule version leave this boundary.
export function reportFeedback(rows: Iterable<Attempt | null>) {
  const versions = new Map<number, ReturnType<typeof counters>>();
  for (const row of uniqueAttempts(rows)) {
    const group = versions.get(row.version) ?? counters(row.version);
    versions.set(row.version, group);
    group.attempts++;
    group.attachments[row.attachment]++;
    group.extraction[row.extraction]++;
    group.outcomes[row.outcome]++;
    for (const key of ["caption", "page", "bio", "category"] as const) {
      if (row.fields[key]) group.fields[key]++;
    }
    if (row.mapFailure) group.mapFailures++;
    if (row.noMapResults) group.noMapResults++;
  }
  return Array.from(versions.values()).sort((a, b) => a.version - b.version).map(group => ({
    ...group, suggestions: group.extraction.suggestion, coverage: group.extraction.suggestion / group.attempts,
    reviewed: group.attempts - group.outcomes.unknown,
  }));
}
