# Resumable releases (#116, draft)

**Acceptance is incomplete. Do not use this branch for a rollout.** The command
`node .agents/skills/liara-deploy/scripts/release.mjs <private-config.json>`
currently stops before preparation, credential access or upload. Production app
selection is also rejected. This gate stays until the actual #115 verifier API,
configuration-preserving release creation, reconciliation and staging acceptance
are integrated. No production mutation was authorized for implementation.

## Implemented boundary

`release-operation.mjs` owns the state machine; `runOperation` in `release.mjs`
adds an exclusive operation lock and private directory permissions. Adapters take
environment values only in memory. `operation.json` holds frozen source/artifact
identity, operation UUID, source/release identifiers, phase and measured stage
milliseconds. It contains no raw environment values, API responses or CLI logs.
Input configuration is fingerprinted; a resumed operation rejects changed inputs.
The caller retains its private input file outside every checkout/archive.

State replacement uses write/fsync/rename. The exclusive lock is never stolen by
age. After a process crash, establish that its PID is dead and no upload subprocess
is running, then remove only that operation's lock; retain the state file. If
ownership cannot be established, stop. Do not delete progress to obtain a retry.
Windows uses an explicit current-user ACL; POSIX uses 0700 directories/0600 files.

Preparation freezes main before building through #114's actual `prepareArtifact`
and checks the returned source identity. If main advances before preparation
finishes, stop instead of deploying the newer commit. An already prepared operation
retains its frozen SHA even as main advances. Reuse test/build evidence only for
matching source, lock and public configuration fingerprints; do not revalidate
unrelated tickets or reprovision mail/DNS. #114 supplies archive, runtime, wrapper,
base image and final smoke provenance. The runtime is rechecked before upload.

Intent is durable **before** upload and release creation. An interruption between
server acceptance and saving its response is uncertain. Reconciliation must prove
the same identity; absence from a possibly delayed listing is insufficient. The
installed CLI's source service exposes no supported lookup/idempotency key, so
unknown upload outcomes stop. No automatic second upload is allowed. Terminal
FAILED/CANCELED/UNHEALTHY outcomes stay failed. Address the confirmed cause, retain
the old evidence and obtain an explicit retry decision before starting a separately
identified operation. No retry/reset command is enabled by this draft.

Environment merge retains every unrelated name/value from the latest read. The
service adapter refuses environment changes because the inspected CLI exposes
whole-set replacement without compare-and-swap. Leaving `envs` absent is the
intended preservation path, but requires real staging validation before activation.
Port, disks, cron, args, health checks and other settings must also be preserved;
the release creation boundary remains disabled until that is demonstrated.

`recordRelease` validates `deploy-vN` against the exact deployed SHA before and
after create/update; an annotated tag resolves through its peeled commit. Existing
tags are never moved. `release-record.mjs` captures GitHub subprocess output,
reads back notes, tag and target, and refuses ambiguous lookup errors. Its actual
GitHub integration still needs staging/test-repository acceptance. No GitHub deploy
record was created during this implementation.

## Separate outcomes

- `deployment-pending`/`*-uncertain`: observe or reconcile the same operation.
- `deployment-failed`: confirmed service failure, no automatic retry.
- `verification-failed`: deployment exists, checks failed; retry checks only.
- `live-verified` with `closeout: pending`: notify promptly before GitHub recording.
- `closeout-incomplete`: live success remains valid, recording must resume.
- `complete`: verification and exact immutable record readback both succeeded.

## Runbook coordination

Prepare anticipated infrastructure/configuration changes in the feature PR before
rollout, clearly marked as anticipated until observed. Never replace dated live
observations with planned values. Ordinary deployment creates no docs-only PR.
Unexpected postdeploy facts go in the release record and a separately scoped
factual-correction issue/PR when necessary. Those corrections do not delay the live
success notification, and incomplete recording is still reported separately.

## Acceptance evidence and remaining work

The local failure tests are simulations of boundary behaviour, **not staging**:
interrupted/ambiguous upload, server continuation after client timeout, repeated
invocation, concurrent configuration rejection, terminal failure, verification
failure, existing tag mismatch, record resumption and exclusive progress handling.
Run `npm run test:deploy` to see real test durations. Operation `durations` accumulates
measured milliseconds per completed/failed stage rather than estimated durations.

On 2 November 2026, `docker compose ls --format json` returned `[]`; this checkout
has no `.env.staging`. No existing dedicated Liara staging app or test GitHub
repository was supplied. The #115 branch was still at its base revision when
integration was inspected. **NOT verified against the real service.** Required
staging stage durations therefore remain unmeasured; local test timings cannot
substitute for them. Keep #116 open and the PR draft with `needs-go`/`needs-review`.

Before acceptance: integrate the actual verifier, implement/prove preservation of
all release configuration and supported release reconciliation, enable the CLI
only for accepted adapters, complete the Docker staging smoke and an existing
dedicated Liara staging release (no spending/provisioning), and verify immutable
records in an authorized test repository. Record prepare/upload/observe/verify/
record durations and all restart cases. Cross-agent deploy review and owner go
are still required. Superseded manual deployment steps can be removed only after
these gates pass; the existing skill remains the authorized operational procedure.
