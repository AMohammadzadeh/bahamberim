# Deployed release verification

`npm run verify:release -- --target <private-target.json> --report <report.json>`
checks a specific validated artifact. It never deploys or discovers a default origin.
Use a fresh unauthenticated browser context; choose only public release-relevant routes.
The Welcome route `/` must be included to exercise its image. No successful login or email is sent.

For #116, import `verifyRelease(target, { authorization, token, browserProbe })` from
`scripts/release-verifier/index.mjs` and `browserProbe` from `browser.mjs` in that directory.
The promise returns report version 1; `ok` is true only if every check passes.
The CLI exits 0 on success, 1 for a completed failed report, 2 for invalid input or verifier failure.
It writes JSON to the supplied report file and stdout. Errors deliberately omit raw diagnostics.
`parseTarget` validates without contacting any target. Limits are enforced by `targetSchema`.
`identityFromArtifact(manifest, buildId)` adapts #114's verified runtime manifest's file hashes;
read the build ID from the same artifact's `.next/BUILD_ID`. Call #114's `verifyArtifact`
first. A READY control-plane state is a prerequisite for an orchestrator, never evidence
that public traffic switched. This command proves serving identity separately.

Example target (replace the identity and asset list from the actual validated artifact):

```json
{
  "version": 1,
  "environment": "staging",
  "origins": ["http://127.0.0.1:3115"],
  "release": "local-115",
  "sourceSha": "0000000000000000000000000000000000000000",
  "buildId": "actual-build-id",
  "assets": [{"path": "/_next/static/chunks/actual.js", "sha256": "0000000000000000000000000000000000000000000000000000000000000000"}],
  "routes": [{"path": "/", "text": "کجا بریم؟"}, {"path": "/signin/password", "text": "ورود"}],
  "glitchtip": {"origin": "http://127.0.0.1:8000", "organization": "release-fixture", "project": "release-fixture", "projectId": "1"},
  "attempts": 6,
  "delayMs": 5000,
  "timeoutMs": 10000
}
```

Include all JS/CSS assets from the artifact, especially the browser instrumentation bundle.
The verifier hashes their actual response bytes, checks the baked DSN project, renders routes,
decodes images with nonzero rectangles, checks build ID in RSC, and requires rendered 404
on `/dev/emails`. HTTP 200 alone cannot establish that a streamed outbox is denied.
Staging requires loopback origins for both website and GlitchTip. HTTPS certificate validation
uses the standard Node and browser trust stores; it is never disabled. Loopback HTTP staging
records its transport explicitly and does not claim HTTPS evidence.

## Synthetic events and bounded side effects

The browser throws once through the shipped global error instrumentation. The server probe
intercepts exactly one password-login action submitted by the shipped form, substituting
`{username:115,password:"probe-passphrase-115"}`. In `loginWithPassword`, normalization throws
before `takeAttempt`, user lookup, session creation or mail. The existing `safe` wrapper
captures the error through shipped `reportUnexpected`/Sentry options. The test
`release probe fails before changing accounts, sessions, throttle or mail, even when repeated`
in `src/lib/core/credentials.test.ts` preserves existing accounts and compares all four tables
after each repeated call. Database startup/migrations can occur on cold start; complete deployment
and health checks first. This probe depends on that exact source behavior: review the proof
when the login action changes. It adds no endpoint or application instrumentation.

The browser may retain the existing `bb_visitor` and `bb_acquisition` analytics cookies from ordinary navigation. Before the malformed login, it refuses any other cookie; afterward the complete cookie snapshot must be unchanged, and the action response must set no cookies, including analytics cookies.

One synthetic event per runtime per invocation is intentional. Repeating verification creates
fresh browser event IDs and server trace IDs; delivery polling only reads and never retriggers.
The server event must match the explicit `sentry-trace` ID; old matching messages cannot pass.
The browser envelope must target the configured GlitchTip project. Readback requires stack
frames, synthetic PII absence, receiver IP `[Filtered]`, and removed request/frame payloads.
A browser event must still contain the receiver-filtered IP marker. A server event may omit user/IP only after that same project has passed the browser privacy check; any exposed IP still fails. Reports distinguish `ipAddress: filtered` from `ipAddress: absent`, so omission is never claimed as direct filtering evidence for the server event. This matches the pinned GlitchTip receiver: its `get_ip_address` does not enrich events with non-routable client IPs, and a server SDK without user data can therefore produce an absent user/IP field.

Only event IDs, frame counts and IP evidence state enter the report; event payloads stay in memory.
The verifier blocks further synthetic work if serving identity or GlitchTip access fails.

Set `GLITCHTIP_READ_TOKEN` privately in the launching environment; do not place it in arguments,
target JSON, logs or PRs. Prefer an existing project member with `project:read` and `event:read`
scopes. No token/account creation against real services is part of this command. Missing access,
wrong project, missing baked DSN, delivery timeout and privacy failure are separate report reasons.
The [local fixture instructions](../scripts/release-verifier/fixtures/README.md) exercise the pinned
real GlitchTip image with disposable credentials; they do not establish hosted-service access.

## Authorized production invocation

After owner authorization, construct an explicit production target with HTTPS custom origins,
the production GlitchTip project, the validated artifact and the intended release label. Then run:

```text
npm run verify:release -- --target <private-production-target.json> --report <sanitized-report.json> --authorize-production <exact-release-label>
```

The release-label acknowledgement is required before any network activity. This documentation
does not authorize a probe. No production probe or rollout is part of #115 implementation.
Inspect reports before publishing; retain release/source/build identity and timestamped event IDs.
Use the existing staging `npm run smoke` alongside this targeted check; #112 owns general staging
CI. Image decode and HTTP checks detect visible image failures. Cache write failures such as #109 can still return valid images and are not detected here; artifact smoke inspects server permission logs. #109 owns the image-permission fix.
