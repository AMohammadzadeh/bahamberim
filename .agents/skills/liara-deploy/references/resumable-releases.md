# Resumable releases (#116, draft)

**Do not use this branch for production.** The entry point is executable for an
explicitly acknowledged, separately provisioned staging app. Real Liara omission
semantics and release provenance fields are NOT verified against the real service.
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

The command freezes clean main, prepares and validates #114's artifact, reads
latest environment privately, uploads once, creates a release, and observes it.
A pending result requires invoking the same configuration again. It does not
launch background observers or automatically upload a second time. Changes to
public/verification configuration reject resume. Main advancing after preparation
does not change the frozen release. #114 remains stacked on #124 and blocked by
#109; this layer does not duplicate the cache correction.

## Service contract and uncertainty

Inspected installed CLI: `lib/commands/deploy.js` uses
`POST v2/projects/<app>/releases` with `sourceID`; `app/logs.js` lists
`GET v1/projects/<app>/releases` with page/count; both read
`GET v1/releases/<id>`. This adapter sends only sourceID and a unique operation
message. It omits envs, port, disks, cron, args, healthCheck, build and all other
configuration fields. It never writes a configuration snapshot, so concurrent
settings cannot be overwritten by this client. Real staging must establish that
the server preserves omitted settings and accepts this minimal body.
Environment edits are refused: no supported atomic compare-and-swap was found.
The existing app must already be Docker on port 3000. No settings are defaulted.

Release reconciliation requires exactly one app-scoped operation marker and an
exact sourceID/message readback. If the service omits these provenance fields,
returns conflicting releases, or has a delayed/limited listing, stop uncertain.
Never infer permission to POST from an absent listing. Upload has no inspected
supported lookup/idempotency API: an uncertain upload remains stopped. No keys,
raw responses, environment values or CLI diagnostics enter operation progress.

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
UUID, and reuses the same source/artifact without another upload. Pending or
uncertain operations cannot use this path. Verification failure retries checks;
closeout failure retries recording. Neither starts another rollout.

## Verification and closeout

Final #115 API (PR #127, source 29046f84062cc519a129ab45f0119d09d2c0ad70) is integrated: `verifyRelease`, `identityFromArtifact`,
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
complete is never claimed without readback. None of these authorizations were
provided or exercised during implementation. No GitHub release was created during implementation.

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
acceptance ticket [#126](https://github.com/AMohammadzadeh/bahamberim/issues/126). No `.env.staging`, dedicated Liara app or authorized test
GitHub repository was supplied. Keep #125 draft with needs-go/needs-review. PR #125 targets main so the existing
CI trigger runs; it includes #114 (PR #124) and cherry-picked final #115 (PR #127).
Preserve those independent PRs and reconcile their commits when merging the stack.

Prepare anticipated runbook facts in the feature PR; dated observed live facts
stay until verified. Unexpected postdeploy factual corrections are separate
from the immediate live notice. Ordinary releases create no docs-only PR.
Remove superseded manual operations only after the replacement passes acceptance.
