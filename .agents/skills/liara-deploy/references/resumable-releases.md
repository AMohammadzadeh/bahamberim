# Resumable releases (#116, draft)

**Do not use this branch for production.** The entry point is executable for an
explicitly acknowledged, separately provisioned staging app. **New uploads and
release creation are disabled:** #126 proved that omitted startup arguments reset
to the image command, and inspected APIs omit the settings needed to preserve them.
Existing uploaded/accepted operations can only reconcile and observe known releases;
an uploaded operation with no accepted release stays stopped.
The manual production procedure in the deployment skill remains authoritative.

## Staging command

Run `node .agents/skills/liara-deploy/scripts/release.mjs <private-config.json>`.
Keep the JSON and operation directory outside every checkout and upload archive.
Required fields: absolute `repo`, absolute `directory`, `app` (never `baham-berim`),
`projectId` (exact service project `_id`, checked before upload and frozen on resume),
`publicConfig` (the explicit #114 public build arguments), `verification` (the
#115 target options: origins, routes, glitchtip and optional bounded timing),
`token` (private GlitchTip access), and `stagingContractAcknowledged: true`.
Artifact source SHA, asset hashes, build ID and release identity are derived by
the command, never accepted from the target options. #115 currently restricts
staging origins to loopback; use an authorized forwarding setup for dedicated
remote staging. No production verifier authorization is supplied by this command.

The intended flow freezes clean main, prepares and validates #114's artifact, reads
latest environment privately, uploads once, creates a release, and observes it.
Currently a new operation stops during validation before upload because the
configuration preservation contract is unavailable.
A pending result requires invoking the same configuration again. It does not
launch background observers or automatically upload a second time. Changes to
public/verification configuration reject resume. Main advancing after preparation
does not change the frozen release. #114/#124 and #115/#127 are merged; #109's runtime
cache correction is also on main via #153.

## Service contract and uncertainty

The [official PaaS schema](https://openapi.liara.ir/paas.yaml), installed CLI,
and #126's real responses establish three separate contracts:

- `POST v2/projects/<app>/releases` requires sourceID, port and type. Before
  creation, validate the exact project ID and read the active release selected by
  `currentRelease` in the app-scoped listing. Require Docker and port 3000, and
  the former create body passed those values. Creation is now disabled pending
  configuration preservation. The project response itself does not expose port.
- `GET v1/projects/<app>/releases` supplies release ID, tag, message, port and
  platform, but truncates messages to 50 characters (observed in #126). The marker
  is `b1:` plus the full SHA256 digest in base64url (46 characters total), over the
  JSON array `["bahamberim-release-v1", operationUUID, uploadedSourceID]`. Both full
  inputs are bound without depending on a truncated human-readable prefix.
  Reconciliation of an earlier accepted create requires exactly one exact marker
  match. A changed UUID/source, a truncated
  legacy marker or a delayed listing cannot authorize a second create request.
- `GET v1/releases/<id>` supplies ID, platform and state, but omits tag, message
  and sourceID. Observe app membership/marker/tag in the listing, then read state
  from the matching detail ID. Never require invented detail provenance fields.

This is request-correlated provenance, not independent sourceID readback: Liara
provides no inspected sourceID field. The artifact asset/build verifier independently
establishes serving identity before live success. Legacy operation state without a
source-bound marker stops for reconciliation rather than adopting a release.
Missing/delayed listings leave creation uncertain and never permit another POST.
Resolve `release-uncertain` from `release-intent` by inspecting the selected app's
releases and retrying the same configuration after the listing catches up, never
by editing or resetting private operation state. If the expected marker remains
absent or conflicting, retain the evidence and stop for operator reconciliation.

The former minimal create body was unsafe: #126's actual v16/v17 comparison
proved that omitting nondefault startup args resets the startup command. The inspected
project, app listing and release detail do not expose a complete authoritative
snapshot of args/health/build/cron settings. The adapter now refuses during
pre-upload validation and again at create, including already-uploaded retries.
No guessed defaults, private stale snapshots or new configuration endpoint are used.
Reconciliation/observation of an already accepted release remain available and never
authorize another POST. A configuration-preserving contract and affected real
acceptance are still required in #126 before enabling creation or marking this PR ready.
Liara exposes no inspected atomic configuration compare-and-swap. Environment edits
remain refused. The existing Docker/port/project identity checks remain in force.

Upload has no inspected supported lookup/idempotency API: an uncertain upload stays
stopped. Keep raw responses, environment values and credentials outside progress/logs.

## Recovery and retry

Private operation state uses write/fsync/rename. Fully initialized lock ownership
(host, PID, random nonce) is atomically published by hard link; filesystems without
hard-link support fail closed. Age never authorizes recovery. Supply
`recoverLockNonce` matching the retained lock to recover a proven-dead same-host
owner, then remove that option for the next invocation. Upload HTTP runs inside
that owner, never in an orphan CLI subprocess. Foreign host, reused/live PID,
legacy empty lock, or unprovable ownership refuses recovery. A separate recovery
lock serializes maintenance; if the recovery process itself crashes, stop and
have the operator establish exclusive maintenance and dead ownership before
removing that recovery lock. Automatic recovery of this second-level lock is
intentionally unsupported; unsafe lock stealing is not a retry mechanism.

For a confirmed deployment-failed state, first address the cause in an issue,
then supply `retryAddressed: "#<issue>"` once. The command rechecks the old release
is terminal, retains the old attempt's identity/durations, assigns a new operation
UUID, and retains the same source/artifact without another upload. New release
creation is currently refused even for this addressed retry. Pending or
uncertain operations cannot use this path. Verification failure retries checks;
closeout failure retries recording. Neither starts another rollout.

## Verification and closeout

The release verifier exports `verifyRelease`, `identityFromArtifact`,
`parseTarget` and `browserProbe`. Artifact verification precedes identity derivation;
the exact tar BUILD_ID and manifest assets feed the verifier. Private
`verification.json` retains its result. The adapter rechecks frozen operation provenance before probing. Only `ok: true` advances to live-verified.
`release-verifier-contract.test.mjs` exercises the real final API and tar inventory
against a modeled loopback HTTP receiver/browser, including stale rendered identity
retry, retained failed reports and changed-provenance refusal; it is not service acceptance.
The command reports live success before recording. Recording defaults to closeout-incomplete. To authorize a future test closeout,
supply `recordRepository` (dedicated test owner/repo), absolute `recordRepo` (a
clone of that repository containing the source commit), and `recordAuthorization`
matching the exact operation UUID from private progress. The production repository
is rejected by this staging command. `release-record.mjs` then performs immutable
create/update and exact tag/notes readback against that test clone's remote;
complete is never claimed without readback. Record authorization is scoped to one operation UUID and must be supplied for each new operation.

## Evidence and acceptance

`npm run test:deploy` covers interruption, ambiguous upload/create, same-release
observation, duplicate prevention, configuration refusal, terminal retry, stale
lock handling, failed verification, immutable tags and closeout resumption.
Linux Docker contract command (read-only checkout mount, no private configuration):

```powershell
docker run --rm --mount "type=bind,source=<checkout>,target=/workspace,readonly" -w /workspace node:24-slim node --test .agents/skills/liara-deploy/scripts/release-liara.test.mjs .agents/skills/liara-deploy/scripts/release-operation.test.mjs
```

This is an executable modeled adapter contract, not Liara staging acceptance.
Local stage milliseconds are captured in operation `durations`; measured Liara
prepare/upload/observe/verify/record durations remain required on the owner
acceptance ticket [#126](https://github.com/AMohammadzadeh/bahamberim/issues/126). Use an existing dedicated staging app and test GitHub repository for this acceptance; the modeled contract does not establish server omission semantics.

Prepare anticipated runbook facts in the feature PR; dated observed live facts
stay until verified. Unexpected postdeploy factual corrections are separate
from the immediate live notice. Ordinary releases create no docs-only PR.
Remove superseded manual operations only after the replacement passes acceptance.
