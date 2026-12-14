// Run with node --import tsx scripts/score-instagram.mjs <frozen public cases.jsonl> ...
// No networking or per-post output. Only predictor inputs cross into the extractor.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { suggestVenue } from "../src/lib/instagram-venue.ts";
import { venueQuery } from "../src/lib/instagram-import.ts";
function norm(s) {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/ك/g, "ک")
    .replace(/[يى]/g, "ی")
    .replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) % 16))
    .replace(/[\u064B-\u065F\u0670\u0640\u200E\u200F]/g, "")
    .replace(/[_\u200C\s]+/gu, " ")
    .replace(/^[#📍\s]+|[.!،,;؛\s]+$/gu, "")
    .trim();
}
function outcome(row, value) {
  if (!value.trim()) return row.accept.length ? "miss" : "abstain";
  if (!row.accept.length) return "falsePositive";
  return row.accept.some((a) => norm(a) === norm(value)) ? "match" : "wrong";
}

if (process.argv.length < 3) throw Error("Supply public evaluation JSONL paths");
for (const file of process.argv.slice(2)) {
  const data = readFileSync(file);
  const rows = data
    .toString("utf8")
    .trim()
    .split(/\r?\n/)
    .map((x) => JSON.parse(x));
  console.log({ count: rows.length, sha256: createHash("sha256").update(data).digest("hex") });
  for (const mode of ["baseline", "caption", "page", "all"]) {
    const counts = { match: 0, wrong: 0, miss: 0, abstain: 0, falsePositive: 0 };
    for (const row of rows) {
      const { caption, page, bio } = row;
      if (![caption, page, bio].every((v) => typeof v === "string") || !Array.isArray(row.accept))
        throw Error("Expected labeled cases");
      const answer =
        mode === "baseline"
          ? venueQuery(caption)
          : suggestVenue({ caption, page: mode === "caption" ? "" : page, bio: mode === "all" ? bio : "" });
      counts[outcome(row, answer)]++;
    }
    console.log(mode, JSON.stringify(counts));
  }
}
