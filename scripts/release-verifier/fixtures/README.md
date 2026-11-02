# Local Docker fixture

Use only disposable local data. These fixtures add the pinned production GlitchTip image and a
separate fresh Postgres to the existing staging stack. Every published port binds loopback.
Choose a unique Compose project name and unused ports before running alongside another worktree.
The example project is `release115`, website port 3115, receiver port 8000.

1. Copy `gt.yml`, `app.yml`, `provision.py` and `proxy.py` into ignored `tmp/release115/`.
2. `docker compose -f tmp/release115/gt.yml up -d` and wait for GlitchTip migrations to finish.
3. Copy `provision.py` to `/tmp/provision.py` in the `gt` service, then run
   `docker compose -f tmp/release115/gt.yml exec -T gt python manage.py shell -c "exec(open('/tmp/provision.py').read())"`.
   This creates only a disposable GlitchTip fixture user/project and a read-scoped token, never a
   website account. Copy `/tmp/release115-access.json` back into ignored `tmp/release115/access.json`.
4. Copy `proxy.py` to `/tmp/proxy.py` in `gt`, then start it with
   `docker compose -f tmp/release115/gt.yml exec -T -d gt python /tmp/proxy.py`.
   The proxy forwards to GlitchTip on 8001 and supplies an artificial routable `X-Forwarded-For`
   address. The receiver omits non-routable loopback IPs; this proxy allows the real receiver
   scrubber's `[Filtered]` behavior to be asserted. It forwards chunked SDK envelopes intact.
5. Create ignored `tmp/release115/.env` with fixture values for `COMPOSE_PROJECT_NAME=release115`,
   `DOMAIN=127.0.0.1`, `DB_PASSWORD`, `AUTH_SECRET`, `CRON_SECRET`, `PASSWORD_LOGIN=1`,
   `DEV_PAGES=0`, `MAIL_MODE=mock`, `APP_PORT=3115`, and `SENTRY_DSN` from the private fixture access
   JSON. Use local dummy database/auth secrets; no hosted credentials are needed.
6. Build/run with the existing staging stack:

```text
docker compose -f docker-compose.yml -f docker-compose.staging.yml -f tmp/release115/gt.yml -f tmp/release115/app.yml --env-file tmp/release115/.env up -d --build app
```

The app shares the receiver's network namespace so the same loopback DSN works for both shipped
runtimes. Read `.next/BUILD_ID` and `.next/static` from the actual app container. Construct the
explicit target described in `docs/release-verifier.md`, hashing all JS/CSS bytes with SHA256 and
recording the source commit used for the build. Use `release-fixture` for both organization and
project. Supply the generated token privately as `GLITCHTIP_READ_TOKEN`.

```text
node scripts/release-verifier/fixtures/matrix.mjs <local-target.json> <sanitized-matrix.json>
```

The matrix runs the real shipped browser/server instrumentation twice against the real receiver.
It then tests wrong project and stale asset expectations against the same Docker app. Missing DSN,
delivery timeout and failed scrubbing use deterministic response fault injection around the real
stack: remove DSN literals and hash those changed bytes, hide the event list after a real probe,
and append synthetic PII to actual raw readback. These are verifier failure tests, not claims that
an image without a DSN was built or that receiver scrubbing was disabled. No successful result is
mocked. Reports identify fault injection. Run the standard `BASE_URL=http://127.0.0.1:3115 npm run smoke`
too, with local fixture environment only.

Clean up only this Compose project with the same file list and `--env-file`, followed by `down -v`.
This removes its disposable databases. Private access files and raw diagnostics stay in ignored
`tmp/`; publish only the sanitized reports. No HTTPS or hosted GlitchTip access is proven locally.
