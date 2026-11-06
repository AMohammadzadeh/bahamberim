# Resumable releases (#116, draft)

**Do not use this branch for production.** The entry point is executable for an
explicitly acknowledged, separately provisioned staging app. **New uploads and
release creation require a complete acknowledged deployment baseline:** #126 proved
that omitted startup arguments reset to the image command, and inspected APIs omit
the settings needed to discover them. Without a baseline, creation stays disabled.
Previously accepted operations can still reconcile and observe their known releases.
The manual production procedure in the deployment skill remains authoritative.

## Staging command

Run `node .agents/skills/liara-deploy/scripts/release.mjs <private-config.json>`.
Keep the JSON and operation directory outside every checkout and upload archive.
Required fields: absolute `repo`, absolute `directory`, `app` (never `baham-berim`),
`projectId` (exact service project `_id`, checked before upload and frozen on resume),
`publicConfig` (the explicit #114 public build arguments), `verification` (the
#115 target options: origins, routes, glitchtip and optional bounded timing),
`token` (private GlitchTip access), and `stagingContractAcknowledged: true`.
New operations additionally require `deploymentBaseline`, described below.
Artifact source SHA, asset hashes, build ID and release identity are derived by
the command, never accepted from the target options. #115 currently restricts
staging origins to loopback; use an authorized forwarding setup for dedicated
remote staging. No production verifier authorization is supplied by this command.

The intended flow freezes clean main, prepares and validates #114's artifact, reads
latest environment privately, uploads once, creates a release, and observes it.
Without a valid release-bound baseline, validation stops before upload. The baseline
is checked again after upload, before create intent, and immediately before POST.
A pending result requires invoking the same configuration again. It does not
launch background observers or automatically upload a second time. Changes to
public/verification/baseline configuration reject resume. Main advancing after preparation
does not change the frozen release. #114/#124 and #115/#127 are merged; #109's runtime
cache correction is also on main via #153.

## Service contract and uncertainty

The [official PaaS schema](https://openapi.liara.ir/paas.yaml), installed CLI,
and #126's real responses establish three separate contracts:

- `POST v2/projects/<app>/releases` requires sourceID, port and type. Before
  creation, validate the exact project ID and read the active release selected by
  `currentRelease` in the app-scoped listing. Require Docker and port 3000, and
  the create body passes those values and the explicit baseline settings. The project
  response itself does not expose port. No environment values are sent in this body.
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

## Private deployment baseline

The former minimal body was unsafe: #126's actual v16/v17 comparison proved that
omitting nondefault args resets the startup command. The inspected project/list/detail
APIs omit these settings even on a known nondefault release. Never construct a
baseline by treating missing API fields as defaults or by copying an old liara.json.

Retain the complete original **accepted create request**, its project/release ID and
the app listing's tag/message/image/disks in private operator storage. Adoption is an
explicit operator assertion about that request, not independent API readback. Only
use it for a controlled, authorized staging release whose request is known; if that
evidence is absent, keep the refusal. Production adoption is not enabled here.

`deploymentBaseline` has this shape (illustrative identities and synthetic settings):

```json
{
  "version": 1,
  "projectId": "exact-project-id",
  "settingsSource": "accepted-create-request",
  "acknowledgedRelease": "exact-release-id",
  "release": {
    "id": "exact-release-id",
    "tag": "v1",
    "message": "exact stored message",
    "imageName": "exact image from the app listing",
    "disks": []
  },
  "settings": {
    "args": ["node", "--title=staging", "server.js"],
    "disks": [],
    "healthCheck": null,
    "cron": null,
    "platformConfig": {},
    "build": { "cache": false, "args": {}, "dockerfile": "Dockerfile" }
  }
}
```

All six settings keys must be explicit. `null` means the option was absent from the
known accepted request; it is omitted again, rather than replaced by a guessed
value. `args` can instead be the exact string array. A nonnull healthCheck retains
the original command array and integer interval/timeout/retries/startPeriod. Build
retains cache/args/Dockerfile and optional location. Only the validated wrapper's
`Dockerfile` is supported. Disk settings must equal the known release's listing.
Nonempty platformConfig, service-managed cron and unknown settings are refused;
Docker cron remains image-owned. This bounded contract does not silently translate
unsupported configurations. Keep args, build values and all raw requests private.

The baseline release must remain READY in the app-scoped listing. Current must be
that exact release, or READY `ENV_UPDATE` with the same image/message/port/disks.
Every numbered release between baseline and current must also be a matching READY
`ENV_UPDATE`. Missing, duplicate or unorderable tags refuse rather than skipping history.
#126 demonstrated that environment-only lineage with preserved custom startup args;
latest envs stay server-owned and are never copied from the baseline. A missing old
listing, changed identity or unsupported setting refuses.
An unrelated deployment in that interval refuses, even if a later environment update
returns the same image/message. An upload-time conflict retains phase `uploaded`
and the source ID, with no create intent/POST. This upload can be reused only if
the original baseline passes again; adopting a new baseline changes the operation
hash and requires a new operation and upload. A later conflict caught after intent
stays uncertain; never reset it merely because the local caller believes no POST happened.

Liara exposes no inspected atomic configuration compare-and-swap. Coordinate other
deployment/configuration writers during this short check/POST window; repeated reads
are not a CAS guarantee. Environment edits by this command remain refused. After a
successful new operation, retain its exact submitted settings and use its confirmed
listing identity for the next baseline, explicitly acknowledging that release. Do
not mutate an existing operation's baseline: its input hash binds all private
baseline fields. Legacy accepted operations without one retain their original hash
and can reconcile/observe/verify/record without authorizing a new create.

Affected real acceptance and cross-agent review remain required in #126 before
marking this PR ready. The manual production procedure remains authoritative.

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
UUID, and retains the same source/artifact without another upload. Its baseline must
still pass the same pre-create checks. Pending or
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
observation, duplicate prevention, baseline preservation/refusal, terminal retry, stale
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
