# Measure paired imports without asking members to grade suggestions

Accepted for implementation in [#287](https://github.com/AMohammadzadeh/bahamberim/issues/287).
Production enablement is a separate decision in [#288](https://github.com/AMohammadzadeh/bahamberim/issues/288).

## Decision

Use the signed share, the first submitted map query, the selected search result and a successful save.
A member follows the existing flow. No added copy, rating, confirmation, DM reply or automatic save.
The server issues a random attempt reference in the five-minute import session. A result carries a
proof bound to that search and the displayed name and coordinates. Only the current tab's add layout
passes that proof to the ordinary save action. Neither value belongs in navigation, cookies or analytics.

Keep first-party totals by rule version in a separate table. The usual event recorder can attach
acquisition and user context. These counters have no such fields. As with [ADR 0005](0005-first-party-product-events.md),
writes are best effort after the response. A lost write or process restart may leave totals incomplete.
Do not infer abandonment from a missing save. Do not equate returning a suggestion with seeing it.

## Interpretation

The first search and the final search associated with a save can differ. Count each separately.
A changed search followed by a save is a possible mismatch. A manually supplied search after a blank
is a possible miss. An unchanged save proves neither the venue nor its branch. Never submit a member
verdict or consent from these observations. The explicit feedback logic in #290 remains separate.
The adapter receives attachment titles. Caption, page name, category and bio availability are unknown.
A missing webhook is outside the paired denominator. Empty map results and map errors are distinct.

## Private review

Only a verified public reference from a single signed attachment may become a candidate. The
[BoxAPI example](https://boxapi.ir/docs/instagram/dm/webhook-shared-content/) shows a URL, title
and media ID. None establishes public visibility. The production policy therefore refuses every
reference and reviewer until trusted visibility evidence and reviewer authorization are implemented.
No extra requests to Instagram, BoxAPI or a model are made. Keep the queue off until #288.

With those checks available, verify at intake, at admission after save, on access and during cleanup.
A private, unverifiable or deleted source is ineligible. Strip tracking data. Limit the single worker
to 256 distinct media entries, containing only a canonical reference, reason, rule version and expiry.
Delete on review, removal request, failed verification or at 30 days from the first qualifying share,
whichever comes first. Timers run without a reviewer and use delays of at most an hour. A restart
erases all examples early. Do not back up this queue, link it to member history or expose a public route.

Reviewers must establish the correct label independently. Retain only sanitized or synthetic regression
cases. Keep the existing publisher- and venue-disjoint holdout frozen. Error-selected examples cannot
estimate overall accuracy.
