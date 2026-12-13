import { z } from "zod";

// Only the trusted import adapter supplies these facts. Never accept them from a form.
const facts = z.strictObject({
  id: z.string().min(1).brand<"InstagramAttempt">(),
  owner: z.string().min(1).brand<"UserId">(),
  list: z.string().min(1).brand<"ListId">(),
  started: z.int().nonnegative(), expires: z.int().positive(),
  version: z.int().positive(), mode: z.enum(["off", "aggregate", "review"]), paired: z.boolean(),
  attachment: z.enum(["reel", "post"]),
  extraction: z.enum(["suggestion", "empty", "ambiguous", "metadata_missing", "provider_failed"]),
  fields: z.strictObject({ caption: z.boolean(), page: z.boolean(), bio: z.boolean(), category: z.boolean() }),
});
type Facts = z.infer<typeof facts>;
const fieldKeys = facts.shape.fields.keyof().options;
const actorSchema = facts.pick({ owner: true, list: true }).extend({ canAdd: z.literal(true), now: z.int() });
type Outcome =
  | "unknown" | "correct" | "wrong_venue" | "wrong_branch" | "confirmed_miss"
  | "no_single_venue" | "missing_metadata" | "provider_failure";
type Attempt = Readonly<Facts & { outcome: Outcome; mapFailure: boolean; noMapResults: boolean }>;

export function startFeedback(input: z.input<typeof facts>): Attempt | null {
  const result = facts.safeParse(input);
  if (!result.success || !result.data.paired || result.data.mode === "off" || result.data.expires <= result.data.started) return null;
  return { ...result.data, outcome: "unknown", mapFailure: false, noMapResults: false };
}

const answer = z.strictObject({
  attemptId: facts.shape.id,
  verdict: z.enum(["same", "wrong", "branch", "venue", "no_single_venue"]),
});

function classify({ extraction, verdict }: { extraction: Facts["extraction"]; verdict: z.infer<typeof answer>["verdict"] }): Outcome {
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
  if (extraction === "empty" || extraction === "ambiguous") return "confirmed_miss";
  return extraction satisfies never;
}

export function submitFeedback({ attempt, actor: context, input }: {
  attempt: Attempt | null;
  actor: { owner: string; list: string; canAdd: boolean; now: number };
  input: unknown;
}): Attempt | null {
  const actor = actorSchema.safeParse(context).data;
  if (!attempt || attempt.outcome !== "unknown" || !actor ||
      actor.owner !== attempt.owner || actor.list !== attempt.list ||
      !(actor.now >= attempt.started && actor.now < attempt.expires)) return attempt;
  const result = answer.safeParse(input);
  if (!result.success || result.data.attemptId !== attempt.id) return attempt;
  return { ...attempt, outcome: classify({ extraction: attempt.extraction, verdict: result.data.verdict }) };
}

type ReviewCheck = {
  attemptId: z.input<typeof facts.shape.id>;
  mode: Facts["mode"];
  consent: "granted" | "withdrawn" | "absent";
  visibility: "public" | "private" | "unknown";
  correctionVerified: boolean;
  now: number;
};

const reviewWindow = 30 * 24 * 60 * 60_000;

// Supply the canonical attempt or its complete history and current server evidence.
// A positive result permits review only until withdrawal, loss of visibility or expiry.
export function eligibleForReview({ history, check }: {
  history: Iterable<Attempt | null>;
  check: ReviewCheck;
}): boolean {
  const id = facts.shape.id.safeParse(check.attemptId);
  if (!id.success) return false;
  const attempt = uniqueAttempts(history).get(id.data);
  return !!attempt &&
    attempt.mode === "review" && check.mode === "review" &&
    check.consent === "granted" && check.visibility === "public" && check.correctionVerified === true &&
    check.now >= attempt.started && check.now < attempt.started + reviewWindow &&
    (attempt.outcome === "wrong_venue" || attempt.outcome === "wrong_branch" || attempt.outcome === "confirmed_miss");
}

export function noteMapResult({ attempt, result }: { attempt: Attempt | null; result: "failed" | "empty" }): Attempt | null {
  if (!attempt) return null;
  return result === "failed" ? { ...attempt, mapFailure: true } : { ...attempt, noMapResults: true };
}

function counters(version: number) {
  return {
    version, attempts: 0, reviewedSuggestions: 0, mapFailures: 0, noMapResults: 0,
    attachments: { post: 0, reel: 0 },
    fields: { caption: 0, page: 0, bio: 0, category: 0 } satisfies Record<keyof Facts["fields"], number>,
    extraction: { suggestion: 0, empty: 0, ambiguous: 0, metadata_missing: 0, provider_failed: 0 },
    outcomes: {
      unknown: 0, correct: 0, wrong_venue: 0, wrong_branch: 0, no_single_venue: 0,
      confirmed_miss: 0, missing_metadata: 0, provider_failure: 0,
    },
  };
}

function sameImport({ a, b }: { a: Attempt; b: Attempt }) {
  return a.owner === b.owner && a.list === b.list && a.started === b.started &&
    a.expires === b.expires && a.version === b.version && a.extraction === b.extraction &&
    a.attachment === b.attachment && a.mode === b.mode && fieldKeys.every(key => a.fields[key] === b.fields[key]);
}

// Ignore stale polls. Conflicting identities invalidate the key. Conflicting
// decisions leave the attempt count intact but cannot be used as evidence.
function uniqueAttempts(rows: Iterable<Attempt | null>) {
  const unique = new Map<Facts["id"], Attempt>();
  const invalid = new Set<Facts["id"]>();
  const disputed = new Set<Facts["id"]>();
  for (const row of rows) {
    if (!row || invalid.has(row.id)) continue;
    const prior = unique.get(row.id);
    if (!prior) {
      unique.set(row.id, row);
      continue;
    }
    if (!sameImport({ a: prior, b: row })) {
      invalid.add(row.id);
      unique.delete(row.id);
      continue;
    }
    if (prior.outcome !== "unknown" && row.outcome !== "unknown" && prior.outcome !== row.outcome) {
      disputed.add(row.id);
    }
    const outcome = prior.outcome === "unknown" ? row.outcome : prior.outcome;
    unique.set(row.id, {
      ...prior, outcome: disputed.has(row.id) ? "unknown" : outcome,
      mapFailure: prior.mapFailure || row.mapFailure,
      noMapResults: prior.noMapResults || row.noMapResults,
    });
  }
  return unique;
}

// Only fixed counters and a rule version leave this boundary.
export function reportFeedback(rows: Iterable<Attempt | null>) {
  const versions = new Map<number, ReturnType<typeof counters>>();
  for (const row of uniqueAttempts(rows).values()) {
    const group = versions.get(row.version) ?? counters(row.version);
    versions.set(row.version, group);
    group.attempts++;
    group.attachments[row.attachment]++;
    group.extraction[row.extraction]++;
    group.outcomes[row.outcome]++;
    for (const key of fieldKeys) {
      if (row.fields[key]) group.fields[key]++;
    }
    if (row.extraction === "suggestion" && row.outcome !== "unknown") group.reviewedSuggestions++;
    if (row.mapFailure) group.mapFailures++;
    if (row.noMapResults) group.noMapResults++;
  }
  return Array.from(versions.values()).sort((a, b) => a.version - b.version).map(group => ({
    ...group, suggestions: group.extraction.suggestion, coverage: group.extraction.suggestion / group.attempts,
    reviewed: group.attempts - group.outcomes.unknown,
  }));
}
