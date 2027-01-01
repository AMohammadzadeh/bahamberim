# Reviewing a v1 change

Start with the [design system](system.md) and the [route inventory](routes.md). Identify the first action, its friction and the smallest cue the user needs. Before changing a shared component, check both presentations. Report anything moved, lost, deferred or unverified.

## Decide what belongs

| If a design adds… | Require this before keeping it |
| --- | --- |
| A second prominent action | Two genuinely separate tasks with their own surfaces. Otherwise keep one commitment and move the other to its natural home. Zero primary buttons is valid on a reading or browsing surface. |
| A label or helper | Name the mistake it prevents or the fact someone cannot infer. Keep field labels, accessible names, recovery and sharing consequences. Cut narration of counts, layouts and obvious actions. |
| A drawing, avatar, ribbon or badge | Say what it helps someone recognize. Keep the illustrated place and compact vote total on a list. Show individual voters on inspection. No extra scene inside the list. |
| A setting or field | Identify the person or operation that uses the answer. Leave it out if nothing changes. Keep a name-only save possible. |
| A control or visual rule | Find the nearest existing pattern. A new variant needs a repeatable reason. Use a single local exception if the constraint is unique. |
| A new write, sharing path or permission | Name the audience, the moment of commitment, denied and uncertain outcomes, and the safe return path. Verify that the current edition can still update the result safely. |

## Review order

1. **Before designing**, write the expected actions by entry and permission from the actual route and approved changes. Include actions that users rely on indirectly. A screen that previously offered Copy must retain it for someone without Edit. Treat the inventory as independent evidence.
2. **While designing**, reuse a component and its state rules. Keep read-only, disabled and hidden distinct. Compare the smallest meaningful example with the least convenient realistic case.
3. **Before presenting**, run the checks below against the changed examples. Resolve measurement failures and any missing action. Review placement, language and behavior manually. If a write or a device outcome is simulated, label it. An untested state remains untested.
4. **When reporting**, give the recommendation, explicitly name moved, combined or retired actions, summarize evidence and flag remaining risk. A small style fix does not need a design vote.


## Run the implementation checks

The trial components share [scoped tokens](../../src/components/trial/trial.module.css). Use these roles for surfaces and typography. ESLint checks for hard-coded color utilities and raw pixel text sizes on new trial controls. Palette values inside artwork are independent of the UI roles.

Use the project verification suite. The [trial browser test](../../e2e/design-trial.spec.ts) checks a real cross-edition journey and the [database test](../../src/lib/design-trial.test.ts) exercises the operator override and exclusion. Extend them when changing those boundaries. Test the actual screens with an independent reviewer on both phone widths and both themes.

## What a person or reviewing agent must still judge

- Do a first-action test. Can someone find Add on the list, details from Pick, and the right café branch from the area? Check the full path using a real role and a changed permission.
- Inspect any change to audience, eligibility, duplicate handling, focus, translations, intentional scrolling and recovery. Check each destination and side effect. A renamed action with a matching identifier can still behave incorrectly.
- Check the rendered variants with long names, 0 and 40 categories, solo and 10 members, several unanimous rows and one place in two categories. Verify unknown save outcomes and both directions of the edition switch when relevant.
- Automated assertions cover specific scenarios. Check keyboard reach, screen reader output, real safe areas and permission-dependent controls on devices before widening.

## Exceptions and ownership

Use a narrowly scoped exception for stable identity colors or illustration details. Keep every control labeled and every action reachable. Keep welcome art and QR paper as documented exceptions. Record component, state, reason, evidence in both themes, owner and recheck condition. Do not relax thresholds globally, erase an expected action or silently update a comparison baseline. A change to permissions, privacy, data integrity or an existing capability needs an explicit product decision.
