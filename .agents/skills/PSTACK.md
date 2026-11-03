# pstack skills

- Source: https://github.com/backnotprop/pstack (skills/ folder)
- Commit: ecec42adbe4f240e4ae19d296768445f0dfbd38e (first import 2026-10-30 at 25abb38; skills/ unchanged between the two)
- Imported: 2026-10-30, statechart added 2026-11-03, unmodified copies

## Copied
Dependencies added later (same 2026-10-30 import): arena, in-your-own-words, how, why, so interrogate and blast-radius work.
Requested: interrogate, blast-radius, create-verification-skill, maintain-verification-skill, typescript-best-practices, reflect, correct.
Principles (referenced by name from the skills above, so they sit beside them): principle-type-system-discipline, principle-boundary-discipline, principle-encode-lessons-in-structure (referenced by the seven); principle-prove-it-works, principle-fix-root-causes, principle-make-operations-idempotent, principle-subtract-before-you-add (added for their themes).
statechart (added 2026-11-03): checks a TLA+ model with TLC and draws a Mermaid statechart. Runs on Node 22.18+; the first run installs TLC and Java with mise (needs the network); SVG rendering uses the npm package pele. ESLint ignores its folder (vendored code trips Next.js rules); the root tsc and vitest never see `.agents/`. Its own tests run with `npm test` inside `statechart/scripts` (needs `fast-check`, not a repo dependency).

## Not copied
poteto-mode, poteto-help, setup-pstack, swarm, create-formal-verification-skill, maintain-formal-verification-skill, video/bot-UI skills and the rest, to keep the set small.
Still dangling: blast-radius -> unslop (advisory); principle-prove-it-works -> show-me-your-work. arena, how and why read an optional pstack-models settings file and mention poteto-mode (not installed; defaults apply).

## Update
Clone the repo shallowly into a temp dir (do not run its scripts), re-copy these folders from skills/ over the ones here, update the commit above.
