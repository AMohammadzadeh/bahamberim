# Private Inbox pilot

Accepted for the implementation of #292. Deployment and enrollment remain separate decisions.

## Access and pairing

Keep a single app and the existing shared list screens. An enabled pilot and an invitation for the authenticated account are both required. The server checks again on writes. A member can see ordinary places in a shared list independently of pilot membership. Source badges and canonical Instagram references live outside the public place record. Other invited members of a destination list can see the shared reference. Manual links do not acquire a badge.

Start pairing in Account. Send one random single-use code by DM within five minutes. This differs from the first-share reply in the mockup because a new sender cannot yet be identified as a tester. The pilot sends no messages. A signed delivery binds one keyed sender digest to one account. Disconnect or revocation forgets the binding. A database trigger records a second digest of the keyed sender and a cutoff time, without an account ID. It rejects delayed codes through the five-minute delivery window. The next pairing attempt prunes expired cutoffs. Rotating the webhook secret requires clearing bindings and pairing again.

A fresh share is saved before acknowledging it. An exact, unique map match fills in the private item after delivery. Only the derived search term reaches the configured search service. A missing title, unavailable search or ambiguous result leaves the share editable. Only canonical post and Reel paths survive. Public previews are optional under [ADR 0012](0012-public-previews.md). The type icon or pin remains the fallback.

The private Inbox belongs to its owner. It is separate from the operator review experiment in #287 and #288. A canonical URL alone never proves that a post is public. Do not copy Inbox data into reviews, analytics or logs. Disconnection preserves saved items. Account removal cascades private items. Dismissal strips the payload, leaving a delivery digest for retry protection.

## Organization

Validate the destination add permission and the source membership in a transaction. Moving between lists also needs delete permission and a place without visits. Use the existing recoverable deletion for the source. Keep notes, visits, personal names and other members’ choices in their original list. Map categories by name. Apply the usual automatic want on the destination. A transfer sends no bulk notification mail. Offer undo only with destination delete permission and refuse if the new place, visits or choices have changed.

## Operator procedure

Use the approved database console privately. The migration inserts no flags or invitations. For a live test the operator first needs owner approval, an active free connection under #279 and the real search check under #283. Leave the old per-list prototype off. A pilot row also blocks the old start action. Choose an existing account ID privately, bind it as the psql variable tester, and repeat the invitation statement per person. Never paste tester identities or credentials in the issue tracker.

```sql
INSERT INTO inbox_members (owner) SELECT id FROM users WHERE id = :'tester'
  ON CONFLICT DO NOTHING;
INSERT INTO inbox_pilot (id, enabled) VALUES (1, true)
  ON CONFLICT (id) DO UPDATE SET enabled = true;
```

To revoke one invitation, run the following statement.

```sql
DELETE FROM inbox_members WHERE owner = :'tester';
```

To pause all access and cancel pending and active pairings, run the following transaction. Re-enabling requires a new pairing.

```sql
BEGIN;
UPDATE inbox_pilot SET enabled = false WHERE id = 1;
UPDATE inbox_members SET code = NULL, issued_at = NULL, sender = NULL, linked_at = NULL;
COMMIT;
```
