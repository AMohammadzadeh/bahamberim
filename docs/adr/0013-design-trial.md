# 13. A reversible presentation trial for one account

Proposed in [issue 298](https://github.com/AMohammadzadeh/bahamberim/issues/298).

## Decision

Keep [Current](../../DESIGN.md) as the default and preserve the same URLs, sessions, permissions, actions and data in [v1](../design-v1/system.md). Resolve presentation on the server from the signed-in ID on each affected page. A missing, disabled or unreadable trial gives Current. No shared list, invitation, email change, cookie, query parameter or Inbox pilot setting can enroll anyone. The singleton constraint limits this trial to one account.

The first evaluation covers Lists, creation with three defaults, browsing, filters, Add, the optional single-category form, Details and voting. The Account switch is independent of the device theme. Inside a list the compact member count leads to settings, the clock opens visit history, and the map moves to the toolbar. The row opens Details. The count inspects votes, the check withdraws and the star changes strength. The Details menu holds edit, delete and permitted transfers, including Copy alone. Keep the manual, pin, link and conditional import paths.

The [route inventory](../design-v1/routes.md) describes the whole target. Other destinations retain Current during evaluation, including the expanded map, Pick, settings, history, invitations, private filing and sign-in. Multiple category assignments and multi-list writes require separate compatibility work. No additional accounts, public rollout, transition work or removal of Current without a new decision.

## Operations

Deploy the additive migration with no row. Use the existing private database operator connection only after release approval. Resolve the owner's verified sign-in address once in a parameterized private lookup. Check exactly one match and confirm the immutable ID. Never commit identifying values, log them in a ticket, or enroll by list ownership. Bind the confirmed ID as parameter 1 on that connection.

```sql
INSERT INTO design_trial (user_id, enabled)
SELECT id, true FROM users WHERE id = $1 AND email IS NOT NULL
RETURNING enabled, prefers_new;
```

Expect exactly one row with both values true. A conflict stops activation. Inspect existing state privately before proceeding. Never replace an existing assignment implicitly.

**Emergency fallback** works independently of the app and preserves the owner's preference.

```sql
UPDATE design_trial SET enabled = false WHERE id = 1 RETURNING enabled;
```

Check the owner and an unrelated member on the same list, fresh navigation, reload and resumed read screens. Verify that voting, authorship, status, access and appearance are unchanged. Leave pending writes and unsaved forms alone. Disconnected or busy screens may retain the previous presentation until the next safe server navigation. To restore after approval, set enabled to true only where id = 1 and user_id matches the reconfirmed ID. The account preference still wins. No restart, schema reversal or data rewind is required.

## Evidence and expansion

Use synthetic people. Compare a same-name café pair with distinct addresses, a name-only save, both vote strengths and withdrawal, plus the peer's view before and after switching. Exercise empty, solo, shared, ten-member and restricted cases, failed saves, interruption, narrow screens, large text and both themes. Record actual coverage in the PR. Evaluate the owner's experience before extending the rollout.
