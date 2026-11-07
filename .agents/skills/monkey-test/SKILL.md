---
name: monkey-test
description: Run exploratory BahamBerim browser tests with two QA accounts, explicit layout checks, and reproducible evidence. Use for monkey testing or broad browser QA.
---

# Monkey test

1. Read [QA accounts](../../../docs/qa-accounts.md). Confirm target environment, identities, notification destinations and QA-only membership. Stay within the user's test scope; preserve baseline fixtures. Use fresh named lists; permanent list deletion needs explicit authorization. Keep credentials and live invite/session tokens out of reports.
2. Inventory reachable routes and meaningful states. Record each case as environment/viewport, state/action, expected, observed, evidence, and pass/fail/untested. If delegating, give workers separate tabs and fixtures; one driver owns A/B collaboration and account-wide changes.
3. Exercise creation/edit/cancel, validation, visits/history, delete/restore, categories, filters/picker, reload/back, duplicate submissions and available interrupted-network/retry states. Verify saved results through fresh navigation.
4. With separate A/B profiles, test invite replacement/revocation/join, creator/member permissions, removal/leave and shared changes. Submit already-open add/edit/visit forms after A revokes permission or removes B. Open the same edit in both accounts: A saves a note, then B changes only the name; fresh-read both fields and check conflict feedback.
5. Check actual viewport dimensions at 320/390/430 px, desktop and short/landscape heights; light/dark, long Persian/mixed text and empty/populated pages. Measure document overflow, bottom-nav gap and computed spacing; scroll to both ends and confirm controls remain reachable. Check Tab/Shift+Tab, Escape, focus containment and restoration. Desktop resizing does not verify physical phone/PWA/keyboard/safe-area behavior.
6. Reproduce failures twice where safe. Save sanitized steps, expected/actual results, measurements or screenshots and fixture IDs under `tmp/`. Separate app defects from tooling timeouts, approval blocks and unproven observations; file deduplicated issues when requested.
7. Restore preferences/permissions, revoke test invitations, remove temporary memberships and close owned tabs. Report retained QA data, confirmed findings, the coverage matrix and untested areas (including unavailable devices, delivery and network tests). Claim only observed coverage.
