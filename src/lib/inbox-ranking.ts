import type { PlaceResult } from "./core/search";
import { clean } from "./instagram-text";
type Category = "cafe" | "restaurant";
export type CategoryHint = Category | "conflict" | null;
const kinds = new Map<string, Category>([
  ["کافه", "cafe"],
  ["cafe", "cafe"],
  ["café", "cafe"],
  ["رستوران", "restaurant"],
  ["restaurant", "restaurant"],
]);

function mapName(raw: string) {
  const tokens = clean(raw)
    .toLowerCase()
    .replace(/^(?:کافی شاپ|کافه بیکری|coffee shop) /u, "کافه ")
    .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) % 16))
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ");
  const kind = kinds.get(tokens[0]) ?? kinds.get(tokens[tokens.length - 1]);
  if (kinds.has(tokens[0])) tokens.shift();
  else if (kinds.has(tokens[tokens.length - 1])) tokens.pop();
  return { kind, name: tokens.join(" ") };
}

// Keep only the derived category across retries. New metadata cannot
// erase evidence that earlier sources disagreed.
export function categoryHint(prior: CategoryHint, ...sources: string[]): CategoryHint {
  let hint = prior;
  for (const source of sources) {
    const text = clean(source).toLowerCase().replace(/کافی شاپ|coffee shop/gu, "کافه");
    for (const token of text.split(/[^\p{L}\p{N}]+/u)) {
      const kind = kinds.get(token);
      if (!kind) continue;
      if (hint && hint !== kind) return "conflict";
      hint = kind;
    }
  }
  return hint;
}

export function automaticTerm(query: string, prior: CategoryHint) {
  const hint = categoryHint(prior, query);
  if (!query || !hint || hint === "conflict") return "";
  return mapName(query).kind ? query : hint + " " + query;
}

// Only a unique complete name may supply coordinates. A second plausible
// branch blocks autofill even when the provider ranks the bare name first.
function ranked(term: string, results: PlaceResult[]) {
  const wanted = mapName(term);
  if (!wanted.name) return results.map((result) => ({ result, score: 0 }));
  return results
    .map((result) => {
      const { kind, name } = mapName(result.name);
      if (
        wanted.kind &&
        ((kind && wanted.kind !== kind) || (result.suggestedKind && wanted.kind !== result.suggestedKind))
      )
        return { result, score: 0 };
      if (name === wanted.name) return { result, score: kind === wanted.kind ? 3 : 2 };
      const branch =
        name.startsWith(wanted.name + " ") ||
        (/(?:^| )(?:شعبه|branch|کافه|رستوران|cafe|restaurant)(?: |$)/u.test(name) &&
          (" " + name + " ").includes(" " + wanted.name + " "));
      return { result, score: branch ? 1 : 0 };
    })
    .sort((a, b) => b.score - a.score);
}

export function rankedChoices(term: string, results: PlaceResult[]) {
  return ranked(term, results).map((entry) => entry.result);
}

export function rankedVenue(term: string, results: PlaceResult[]) {
  const candidates = ranked(term, results);
  return candidates[0]?.score >= 2 && !candidates[1]?.score ? candidates[0].result : null;
}
