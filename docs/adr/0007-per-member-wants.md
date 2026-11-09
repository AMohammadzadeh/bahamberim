# Per-member wants replace place priority

Issue #239 records the owner's 2026-11-10 decision: each current member has their own **want** (بریم), ordinary or strong (حتماً بریم), instead of assigning a shared priority to a place. Strong wants count twice; all-current-member agreement leads the future order only when there are at least two members. Solo lists put strong wants first, then newest, without giving ordinary wants an advantage over no want. The owner approved importing a creator's old high priority as strong and all other priorities as ordinary as an approximation, not historical evidence of individual intent.

The additive release leaves priority, screens and ordering unchanged. Activation is a separate, acknowledged operation at #240 cutover. Until then automatic add/go-again selection is dormant: otherwise a new organic ordinary row would incorrectly block a high-to-strong import. #241 owns dropping priority. Wants send no push, email or in-app notification in v1; existing add and status notifications remain. Quiet-period notification policy and #242 work are deferred.

## Durable completion and concurrency

`want_lifecycle` is a singleton, seeded inactive by the migration. Conversion and activation commit together, once; `converted_at` survives clear, deletion, leave/rejoin and operational pause. Its scope is active lists and not-deleted places whose creators are current members, including done places (stored wants on done places remain hidden). Existing organic rows and intent tombstones are preserved. Skipped creators or soft-deleted places restored later never receive an import on a rerun; they start with no imported want and can choose organically. A rollback does not authorize a second historical interpretation.

Each explicit command names an authenticated actor, desired level, membership generation, place-round generation, stream UUID, sequence and expected revision. There is no target-member parameter. The place row serializes writes. The membership row is held with a key-share lock and both wants and intent cursors cascade from membership, so removal either precedes a rejected write or follows and deletes it. Leave/rejoin changes the membership generation; go-again changes the place generation and clears cursors, rejecting requests from the old round.

A stream numbers taps monotonically before dispatch. Higher sequence wins within the current stream even if delivery is reversed; lower sequence is ignored; an exact duplicate is a no-op and a same-sequence different state conflicts. A different stream must supply the current revision, so stale tabs cannot silently override another stream. #240 must retain the stream UUID and next sequence until all requests settle, coalesce unsent taps, and on conflict refetch and show current state. It must never automatically replay an old request after a conflict. A deliberate fresh choice can start a new stream using the refreshed revision. This bounded ordering avoids trusting client clocks and does not claim a total ordering of human intent across devices.

The latest visit's go-again choice (including changing false to true on edit) clears wants and selects the actor's ordinary want. Reopening a done place does the same; retrying an already-reopened place preserves subsequent choices. Adding/editing an older historical visit does not reset the current round. Recording a visit without go-again retains wants in storage and excludes them from the read model. Wants do not affect edit-place permission.

The first-party `want_changed` event contains IDs and a fixed level enum only, uses the existing recorder and remains off by default. Conversion, cleanup and no-ops emit no event. Event delivery remains best effort, independently of transactional intent storage.

## Cutover and rollback

See [the #240 operator procedure](../member-wants-cutover.md). That procedure, its #240 implementation and cross-model review must be accepted before activation. This ADR records the design; the PR still needs the owner's `go` for its migration. Neither merging #239 nor installing its migration authorizes conversion or deployment.
