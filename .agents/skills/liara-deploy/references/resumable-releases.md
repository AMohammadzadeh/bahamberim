# Resumable releases

Run `node .agents/skills/liara-deploy/scripts/release.mjs <private-config.json>`
from a stable helper checkout. Production requires the helper and `repo` to be the
same clean checkout of the intended published `main` commit. Preparation freezes
that SHA, builds and validates the runtime artifact, then stops before upload until
the operation has its owner authorization. Implementation approval alone is never
rollout authorization.

## Private configuration and planning

Keep the JSON and operation directory outside every checkout and upload archive.
Common fields are absolute `repo` and `directory`, `app`, exact service `projectId`,
`publicConfig` (all public build arguments in the artifact guide), `verification`
(origins, routes, GlitchTip project and optional bounded timing), and private `token`
(scoped GlitchTip read access). Artifact hashes, BUILD_ID, source and release identity
are derived by the command. Do not print the JSON, raw service responses or settings.

For dedicated staging use `environment: "staging"`,
`stagingContractAcknowledged: true`, and an app other than `baham-berim`. Its verifier
accepts loopback origins; use an authorized forwarding setup for hosted staging.
Staging recording requires a dedicated test `recordRepository`, absolute `recordRepo`
clone and exact operation UUID in `recordAuthorization`. It refuses the production
repository and production acknowledgements.

For production use `environment: "production"`, `app: "baham-berim"`, the inspected
production project ID, and a `databasePlan`. Recording is fixed to
`AMohammadzadeh/bahamberim`; `recordRepo` defaults to `repo` and its origin is checked.
Production verification requires explicit HTTPS origins, including the intended
custom domains, and the scoped production GlitchTip target. Do not borrow staging
credentials or use the production verifier to obtain rollout permission.

`databasePlan` is either `{ "mode": "unchanged" }`, after reviewing the frozen
release's schema scope, or the following completed-backup acknowledgement:

```json
{
  "mode": "migrations",
  "ownerGo": "reference to the owner's schema-change authorization",
  "backup": {
    "name": "verified-backup-name",
    "completedAt": "2026-11-06T00:00:00Z",
    "bytes": 12345
  }
}
```

These are operator assertions, not automatic backup/migration checks. Complete the
skill's schema, compatibility and backup checks before authorizing upload or health
probes; starting the new app may apply migrations.

Every new operation needs exactly one complete configuration intent: an accepted
`deploymentBaseline`, or explicit `configurationInitialization` as described below.
Run the command first with no production acknowledgements. It prepares the concrete
artifact and returns `deployment-authorization-required`, with operation UUID,
frozen source SHA and configuration hash. Inspect its private `operation.json`,
manifest, evidence and intended settings before proceeding. Preparation sends no
upload or release-create request and performs no production verifier probes.

Only once the existing owner instruction authorizes this exact release and settings,
add `productionAuthorization` to the private config:

```json
{
  "operationId": "UUID returned by the command",
  "sourceSha": "full frozen main SHA",
  "configuration": "64-character configuration hash returned by the command",
  "scope": "preserve",
  "ownerGo": "reference to the actual owner's rollout authorization"
}
```

Use scope `initialize` only when that owner authorization explicitly names the
initial settings. A nonempty reference is an acknowledgement of authority, not a
new grant from this program. Never fill it from a code-review or merge approval.
Invoking the same config resumes one upload/create/observation. While pending,
invoke it again at ordinary polling intervals; it launches no background observer.

After READY, production returns `release-confirmation-required` before any browser,
health, synthetic error or GlitchTip readback probe. Inspect the exact release, then
add the acknowledgement of the authorized verification scope:

```json
{
  "operationId": "same operation UUID",
  "sourceSha": "same full frozen main SHA",
  "releaseId": "exact observed Liara release ID",
  "tag": "v28",
  "ownerGo": "reference to the existing exact-release verification authorization"
}
```

Store that object as `productionConfirmation`. To permit immutable closeout, also
set `recordAuthorization` to the same operation UUID. Existing owner instructions
can cover all three actions; do not ask again when they already do. These authority
fields are outside the operation hash so they can be added after review. Changes to
source scope, environment, public/verification options, database plan or configuration
intent refuse resume. Refreshing main never changes the already frozen release;
preparation can finish that ancestor after main advances, without building newer code.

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
use it only when that request is known. If historical evidence is absent, preservation
refuses; use explicit authorized initialization rather than inventing an old request.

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
are not a CAS guarantee. Environment edits by this command remain refused. Before verification of a
successful new operation, the command requires its exact active READY release and
atomically captures `deployment-baseline.json`: the submitted settings, confirmed
listing identity and operation/source/configuration binding. Retain it privately.
Its baseline fields are the next operation's `deploymentBaseline`; explicitly
acknowledge that release and do not mutate an existing operation's baseline: its input hash binds all private
baseline fields. Legacy accepted operations without one retain their original hash
and can reconcile/observe/verify/record without authorizing a new create.

## Establishing the first baseline

The original manual production release has no retained complete accepted request.
`node .agents/skills/liara-deploy/scripts/release.mjs inspect <private-config.json>`
performs read-only project/current-READY inspection and writes
`current-release-anchor.json`. This action needs the common repo/directory/app/project
fields but no database plan or deployment acknowledgement; it neither freezes an
operation nor discovers hidden optional settings. It cannot run retry/lock maintenance.

Construct `configurationInitialization` from that anchor's version/project/release,
set `acknowledgedRelease` to the anchor release ID and `settingsSource` to
`"authorized-initialization"`, then supply **all six** intended `settings` fields
shown in the baseline example. Review actual startup arguments, disk mounts,
health command, image-owned cron, supported platform settings and wrapper build
options with the owner. `null`, empty arrays and empty objects are deliberate
choices here, never inferred provider defaults. This can replace unknown historical
settings and must be named in the rollout's initialization authorization. Target disk
mounts may differ from the old anchor only in this mode. Latest envs still stay
server-owned. Unsupported cron/platform settings still refuse.

The anchor must pass the same complete READY environment-only lineage check before
upload and creation. The resulting accepted request becomes the privately captured
baseline for subsequent preservation. Never combine initialization and preservation
or edit an existing operation's settings. See
[the first-baseline decision](../../../../docs/adr/0004-initialize-unknown-deployment-settings.md).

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
uncertain operations cannot use this path. A `baseline-capture-failed` result means the accepted request could not be captured
before any live verifier probe; phase stays `verify`. Resolve the exact release or
private-storage conflict and resume the same operation, without another rollout.
Verification failure retries checks; closeout failure retries recording. Neither starts another rollout.

## Verification and closeout

The release verifier exports `verifyRelease`, `identityFromArtifact`,
`parseTarget` and `browserProbe`. Artifact verification precedes identity derivation;
the exact tar BUILD_ID and manifest assets feed the verifier. Private
`verification.json` retains its result. The adapter rechecks frozen operation provenance before probing. Only `ok: true` advances to live-verified.
`release-verifier-contract.test.mjs` exercises the real final API and tar inventory
against a modeled loopback HTTP receiver/browser, including stale rendered identity
retry, retained failed reports and changed-provenance refusal; it is not service acceptance.
The command reports `live-verified` with closeout pending before recording.
A record failure returns `closeout-incomplete`; repeat the same config to finish
recording without another upload, rollout or probe. Recording checks the captured
baseline's operation/source/configuration/release/settings binding, but a later
unrelated rollout does not invalidate historical closeout of an already verified
release. Legacy accepted staging operations without a baseline retain read-only
recovery and their original input hashes.

`release-record.mjs` creates or updates `deploy-v<Liara number>` on the frozen source
SHA in the selected repository. It checks remote origin, existing and final tag
resolution, exact source target and exact notes readback. A foreign tag is never
moved. Missing authorization, uncertain GitHub state or failed readback leaves
closeout incomplete. The notes distinguish initialized settings from preservation
and identify the operator's database/backup plan without publishing approval text
or secret values. Only completed immutable readback means `complete`.

## Evidence and acceptance

`npm run test:deploy` covers interruption, ambiguous upload/create, same-release
observation, duplicate prevention, baseline preservation/refusal, terminal retry, stale
lock handling, failed verification, immutable tags and closeout resumption.
Linux Docker contract command (read-only checkout mount, no private configuration):

```powershell
docker run --rm --mount "type=bind,source=<checkout>,target=/workspace,readonly" -w /workspace node:24-slim node --test .agents/skills/liara-deploy/scripts/release-liara.test.mjs .agents/skills/liara-deploy/scripts/release-operation.test.mjs
```

This is an executable modeled adapter contract, not Liara staging acceptance.
Local stage milliseconds are captured in operation `durations`. Real staging
acceptance and measured prepare/upload/observe/verify/record durations are retained
in [#126](https://github.com/AMohammadzadeh/bahamberim/issues/126#issuecomment-6674015587)
and [the full hosted run](https://github.com/AMohammadzadeh/bahamberim/pull/125#issuecomment-6671880401).
This covers the staging service seams; production authorization, confirmation and
recording contracts are tested with modeled boundaries, not a production rollout.
The modeled contracts do not independently establish provider omission semantics.

Prepare anticipated runbook facts in the feature PR; dated observed live facts
stay until verified. Unexpected postdeploy factual corrections are separate
from the immediate live notice. Ordinary releases create no docs-only PR.
Ordinary deployment and closeout use this command; the deployment skill retains
separately authorized legacy recovery and rollback procedures.
