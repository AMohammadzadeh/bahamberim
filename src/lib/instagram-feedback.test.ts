import { expect, it } from "vitest";
import { startFeedback, submitFeedback, eligibleForReview, noteMapResult, reportFeedback } from "./instagram-feedback";

const facts = {
  id: "attempt-a", owner: "member-a", list: "list-a", started: 100, expires: 500,
  version: 2, mode: "review", paired: true, attachment: "reel", extraction: "suggestion",
  fields: { caption: true, page: true, bio: false, category: true },
} as const;
const actor = { owner: facts.owner, list: facts.list, canAdd: true, now: 200 };
const correct = { attemptId: facts.id, verdict: "same" };

it("needs explicit feedback before crediting a suggested place", () => {
  const attempt = startFeedback(facts);
  expect(attempt?.outcome).toBe("unknown");
  expect(submitFeedback({ attempt, actor, input: correct })?.outcome).toBe("correct");
});

it.each([
  ["suggestion", "wrong", "wrong_venue"],
  ["suggestion", "branch", "wrong_branch"],
  ["suggestion", "no_single_venue", "no_single_venue"],
  ["empty", "venue", "confirmed_miss"],
  ["ambiguous", "venue", "confirmed_miss"],
  ["ambiguous", "no_single_venue", "no_single_venue"],
  ["metadata_missing", "venue", "missing_metadata"],
  ["provider_failed", "venue", "provider_failure"],
  ["empty", "same", "unknown"],
  ["suggestion", "venue", "unknown"],
  ["suggestion", "edit_spelling", "unknown"],
  ["suggestion", "save", "unknown"],
  ["empty", "unrelated_save", "unknown"],
  ["ambiguous", "branch", "unknown"],
] as const)("classifies %s with %s as %s", (extraction, verdict, expected) => {
  const attempt = startFeedback({ ...facts, extraction });
  const result = submitFeedback({ attempt, actor, input: { attemptId: facts.id, verdict } });
  expect(result?.outcome).toBe(expected);
});

it("ignores disabled or unpaired input and malformed time windows", () => {
  expect(startFeedback({ ...facts, mode: "off" })).toBeNull();
  expect(startFeedback({ ...facts, paired: false })).toBeNull();
  expect(startFeedback({ ...facts, expires: facts.started })).toBeNull();
});

it("accepts only a first explicit verdict from the authorized member before expiry", () => {
  const attempt = startFeedback(facts);
  for (const change of [{ owner: "other" }, { list: "other" }, { canAdd: false },
    { now: 99 }, { now: 500 }, { now: NaN }]) {
    expect(submitFeedback({ attempt, actor: { ...actor, ...change }, input: correct })?.outcome).toBe("unknown");
  }
  for (const input of [{ ...correct, attemptId: "other" }, { ...correct, extraction: "empty" }, null]) {
    expect(submitFeedback({ attempt, actor, input })?.outcome).toBe("unknown");
  }
  const done = submitFeedback({ attempt, actor, input: correct });
  expect(submitFeedback({ attempt: done, actor, input: correct })?.outcome).toBe("correct");
  expect(submitFeedback({ attempt: done, actor, input: { ...correct, verdict: "wrong" } })?.outcome).toBe("correct");
});

const proof = {
  attemptId: facts.id, mode: "review", consent: "granted", visibility: "public",
  correctionVerified: true, now: facts.expires + 1,
} as const;

it("allows only verified, contributed corrections to a public share in review mode", () => {
  const suggested = startFeedback(facts);
  const wrong = submitFeedback({ attempt: suggested, actor, input: { ...correct, verdict: "wrong" } });
  expect(eligibleForReview({ history: [wrong], check: proof })).toBe(true);
  for (const change of [
    { mode: "off" }, { mode: "aggregate" }, { consent: "absent" }, { consent: "withdrawn" },
    { visibility: "unknown" }, { visibility: "private" }, { correctionVerified: false },
    { attemptId: "other" }, { now: 99 }, { now: NaN }, { now: 100 + 30 * 86_400_000 },
  ] as const) {
    expect(eligibleForReview({ history: [wrong], check: { ...proof, ...change } })).toBe(false);
  }
  expect(eligibleForReview({ history: [wrong], check: { ...proof, now: 99 + 30 * 86_400_000 } })).toBe(true);
  for (const mode of ["off", "aggregate"] as const) {
    const attempt = startFeedback({ ...facts, mode });
    const verdict = submitFeedback({ attempt, actor, input: { ...correct, verdict: "wrong" } });
    expect(eligibleForReview({ history: [verdict], check: proof })).toBe(false);
  }
  expect(eligibleForReview({ history: [suggested], check: proof })).toBe(false);
  expect(eligibleForReview({ history: [submitFeedback({ attempt: suggested, actor, input: correct })], check: proof })).toBe(false);
  const branch = submitFeedback({ attempt: suggested, actor, input: { ...correct, verdict: "branch" } });
  expect(eligibleForReview({ history: [branch], check: proof })).toBe(true);
  for (const extraction of ["empty", "ambiguous", "metadata_missing", "provider_failed"] as const) {
    const attempt = startFeedback({ ...facts, extraction });
    const recovered = submitFeedback({ attempt, actor, input: { ...correct, verdict: "venue" } });
    expect(eligibleForReview({ history: [recovered], check: proof })).toBe(extraction === "empty" || extraction === "ambiguous");
  }
});

it("counts each paired import once, keeping unknown outcomes and map problems separate", () => {
  const started = startFeedback(facts);
  const retry = startFeedback(facts);
  const failed = noteMapResult({ attempt: started, result: "failed" });
  const empty = noteMapResult({ attempt: failed, result: "empty" });
  const answered = submitFeedback({ attempt: empty, actor, input: correct });
  const other = startFeedback({ ...facts, id: "attempt-b", attachment: "post", extraction: "empty" });
  const report = reportFeedback([null, started, failed, empty, answered, answered, retry, other]);
  expect(report).toEqual([{
    version: 2, attempts: 2, suggestions: 1, coverage: 0.5,
    reviewed: 1, reviewedSuggestions: 1, mapFailures: 1, noMapResults: 1,
    attachments: { post: 1, reel: 1 },
    fields: { caption: 2, page: 2, bio: 0, category: 2 },
    extraction: { suggestion: 1, empty: 1, ambiguous: 0, metadata_missing: 0, provider_failed: 0 },
    outcomes: {
      unknown: 1, correct: 1, wrong_venue: 0, wrong_branch: 0, no_single_venue: 0,
      confirmed_miss: 0, missing_metadata: 0, provider_failure: 0,
    },
  }]);
  expect(reportFeedback([answered, retry, other])).toEqual(report);
});

it("groups versions independently and rejects unbounded report dimensions", () => {
  const bad = { ...facts, caption: "private" };
  expect(startFeedback(bad)).toBeNull();
  expect(startFeedback({ ...facts, version: NaN })).toBeNull();
  expect(reportFeedback([null])).toEqual([]);
  const first = startFeedback({ ...facts, id: "other", version: 1, extraction: "provider_failed" });
  expect(reportFeedback([startFeedback(facts), first])).toMatchObject([
    { version: 1, attempts: 1, coverage: 0, reviewed: 0, extraction: { provider_failed: 1 } },
    { version: 2, attempts: 1, coverage: 1, reviewed: 0 },
  ]);
});

it("does not apply an answer from a conflicting copy of the same attempt ID", () => {
  const started = startFeedback(facts);
  for (const change of [{ owner: "other" }, { list: "other" }, { started: 120 }, { version: 3 },
    { fields: { ...facts.fields, caption: false } }]) {
    const conflicting = startFeedback({ ...facts, ...change });
    const otherActor = { ...actor, owner: change.owner ?? actor.owner, list: change.list ?? actor.list };
    const answered = submitFeedback({ attempt: conflicting, actor: otherActor, input: correct });
    expect(answered?.outcome).toBe("correct");
    expect(reportFeedback([started, answered])).toEqual([]);
    expect(reportFeedback([answered, started])).toEqual([]);
  }
});

it("quarantines conflicting decisions regardless of delivery order", () => {
  const started = startFeedback(facts);
  const same = submitFeedback({ attempt: started, actor, input: correct });
  const wrong = submitFeedback({ attempt: started, actor, input: { ...correct, verdict: "wrong" } });
  for (const history of [[same, wrong, wrong], [wrong, same, started]]) {
    expect(reportFeedback(history)).toMatchObject([
      { attempts: 1, reviewedSuggestions: 0, outcomes: { unknown: 1 } },
    ]);
    expect(eligibleForReview({ history, check: proof })).toBe(false);
  }
});

it("distinguishes feedback on a suggestion from feedback on a blank", () => {
  const blank = startFeedback({ ...facts, id: "blank", extraction: "empty" });
  const result = submitFeedback({ attempt: blank, actor, input: { attemptId: "blank", verdict: "no_single_venue" } });
  expect(reportFeedback([result, startFeedback(facts)])).toMatchObject([
    { suggestions: 1, reviewed: 1, reviewedSuggestions: 0 },
  ]);
});
