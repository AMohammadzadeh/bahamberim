# Build-once runtime artifacts

Preparation is local and does not authorize a rollout. Run from an issue checkout;
the application source is always the SHA resolved from local `refs/heads/main` at
command start. Refresh main deliberately before preparation, then record that SHA.
No dirty working-tree files enter the build. The helper's own revision is recorded
separately as packaging provenance.

## Prepare

1. Read the deployment skill and current live-state runbook. Ensure #109's runtime
   cache fix is present in main: the final smoke requires UID1000 to write cache
   and optimize Welcome's image. This helper preserves that fix in the runtime;
   it never patches application files or permissions.
2. Write a private local JSON file containing **every** `ARG NEXT_PUBLIC_*` in
   main's Dockerfile. Retain current public map settings and GlitchTip website DSN
   for a release. An empty string explicitly disables that feature; use empty
   settings only for an intentional mock staging build. Private runtime variables
   (`DATABASE_URL`, auth/cron secrets, SMTP and server map keys) are rejected here.
   Use the private secret handoff when required; never print configuration.
3. Run one command (Node, Docker Linux engine, Git and installed Liara CLI required):

   ```powershell
   node .agents/skills/liara-deploy/scripts/runtime-artifact.mjs <public-build.json> <existing-output-parent-outside-checkout>
   ```

   CLI discovery is shared with `preflight.mjs`; set `LIARA_CLI_ROOT` when needed.
   Output uses a unique `bahamberim-artifact-*` directory. Failure leaves a `FAILED`
   marker and diagnostic workspace; never deploy it. Reruns allocate a fresh workspace.
   Success returns the artifact directory, manifest path, local final-image tag and
   actual CLI upload inventory. Retain the sibling `evidence.json` too.

The command inventories the frozen Git archive before extraction, runs existing
source preflight including the builder npm/Linux lock check, resolves `node:24-slim`
to an immutable digest and pins the source Dockerfile's Node stages. It builds once
with only declared public arguments and no inherited private build environment.
The generated local recipe adds a locked npm download-cache mount, retaining
lockfile-verified downloads when an install is interrupted. This BuildKit syntax
stays local: the production Dockerfile and uploaded wrapper are unchanged.
Liara v27 (release ID 6aeca5a57add7544945fe078, 5 November 2026) returned legacy
`Step 1/7` build output; BuildKit support there is not established.
It exports `/app` as a metadata-preserving tar, allows only the standalone runtime,
public assets and migrations, and rejects private/local/probe paths, escaping or
cyclic symbolic links, hard links and special entries. Internal standalone links
are retained and included in runtime identity along with directory metadata.
Unknown filenames still require human inventory review; filename policy cannot
detect an arbitrarily named secret or identify secret bytes in compiled code.

The deployable Dockerfile contains only the same pinned base, the runtime tar,
runtime defaults, UID/GID1000 and the server command. There is no cloud `RUN`, npm
install or compilation. Its `/app` bytes, modes and ownership must match the built
image. The final wrapper is then started with the existing Docker staging database
and healthcheck in a unique project, using fresh local fixture data, mock mail,
no host ports and no production credentials. Health, Welcome, UID1000, cache access,
image optimization and absence of permission errors are required. The project and
its database volume are removed afterward. This is runtime staging evidence;
real Neshan/SMTP/GlitchTip acceptance remains a separate staging gate.

## API for #116

Import `scripts/runtime-artifact.mjs` relative to this skill:

- `prepareArtifact({ repo, outputParent, publicConfig, cliRoot, sourceSha })` resolves
  main, or retains the explicitly frozen main ancestor on resume, then builds and verifies, returns `{ artifact, manifest, image, upload }`.
- `verifyArtifact({ artifact, cliRoot })` checks runtime hashes, inventory and the
  supported wrapper recipe, returning the manifest. It never uploads or deploys.
- `inspectUpload({ artifact, cliRoot })` first verifies, then uses the installed
  CLI's actual archive implementation to require exactly `Dockerfile`,
  `manifest.json`, `runtime.tar`; returns compressed bytes, content hash and inventory.
  The CLI reads the verified `liara.json` locally and excludes it from upload.
- `smokeArtifact({ image, root, repo })` can rerun the final staging gate on the
  retained local image, using a task-owned diagnostic directory. It returns smoke
  evidence; it does not create a completed artifact manifest on its own.

The manifest records source SHA/archive hash, lock hash, original and wrapper
Dockerfile fingerprints, helper provenance, resolved base, builder npm/platform/image,
public-config names/fingerprint, every runtime file hash/mode/owner, runtime tar
digest, final image ID and successful smoke evidence. `evidence.json` records source
preflight and upload content hashes. Manifest timestamps are intentionally omitted.

## Release and rollback

Use [the resumable command](resumable-releases.md) for ordinary releases, only
after required reviews, owner go and separate rollout authorization. It rechecks
`inspectUpload` before upload and uses one frozen artifact throughout recovery.
Review its larger runtime upload size explicitly rather than applying the 5 MiB
source budget. No public build arguments are needed in the cloud because those
values are baked into the tested runtime; private runtime configuration stays in
Liara. The command handles release observation, HTTPS verification and immutable
record closeout under the deployment skill's authorization gates.

Record source SHA, manifest/runtime/upload hashes, base and final image IDs, public
configuration fingerprint, previous release ID/image and schema compatibility in
the release record. Keep the exact artifact and evidence for rollback: verify it
before reuse, or select the previous known healthy Liara image after checking its
schema/config compatibility. Rebuilding main creates a new artifact, not the same
rollback input. Database restores require separate authorization. No production
state changes are part of artifact preparation.

Run `npm run test:deploy` after helper edits. CI runs it inside required `checks`
on the full verification path, installing the pinned tooling CLI in a temporary
directory so archive integration cases run instead of silently skipping. The
documentation-only path skips both the CLI install and packaging tests.
#112/#118 owns general integration staging CI.
