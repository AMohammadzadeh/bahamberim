# Staging stack (Docker, real services)

A production-shaped copy of the app on your machine: the same `Dockerfile`, Postgres 17, and your real
third-party keys, so a change that talks to Neshan, SMTP, web-push, GlitchTip or Plausible is tested against
the real service before it reaches Liara. Caddy, the daily backup and the reminder scheduler are left out.

## Run it

```bash
cp .env.staging.example .env.staging          # once per worktree; fill in the keys you want to test
docker compose -f docker-compose.yml -f docker-compose.staging.yml --env-file .env.staging up -d --build
npm run smoke                                   # BASE_URL defaults to http://localhost:3100
docker compose -f docker-compose.yml -f docker-compose.staging.yml --env-file .env.staging logs -f app
docker compose -f docker-compose.yml -f docker-compose.staging.yml --env-file .env.staging down -v   # -v drops the database
```

`.env.staging` is git-ignored. It holds real keys; never paste it into a PR or an issue.

### One stack per worktree

Two worktrees must not share a project name or a port. In each `.env.staging` set a distinct
`COMPOSE_PROJECT_NAME` (for example `bahamberim-61`) and `APP_PORT` (3100, 3101, ...). The port is
published on loopback only; set `APP_BIND=0.0.0.0` when you need to open it from a phone, and only
on a network you trust, because mock mail mode accepts a fixed sign-in code. Then
`BASE_URL=http://localhost:3101 npm run smoke`. `docker compose ls` shows what is running.

### Which keys

| Service | Variables | Staging rule |
| --- | --- | --- |
| Mail (Netafraz SMTP) | `MAIL_MODE=smtp`, `SMTP_*` | The code has no recipient allow-list. Use only your own address for sign-in, invites and lists. The low `SMTP_*_LIMIT` values in the example cap a mistake at a few mails. Default `MAIL_MODE=mock` keeps everything on `/dev/emails`. |
| Neshan maps and search | `NESHAN_API_KEY`, `NESHAN_SEARCH_API_KEY`, `NESHAN_SEARCH`, `NEXT_PUBLIC_MAP_PROVIDER`, `NEXT_PUBLIC_NESHAN_MAP_KEY` | Separate staging credentials for maps, reverse geocoding and Search; never the production keys. The browser key is a build argument: rebuild after changing it. |
| Place search (Photon / Neshan) | `PLACE_SEARCH_URL`, `NESHAN_SEARCH`, `NESHAN_SEARCH_API_KEY`, `NESHAN_API_KEY` | The Docker image runs in production mode. Empty means search unavailable unless `NESHAN_SEARCH=1` and an activated Search key are set (`NESHAN_SEARCH_API_KEY`, falling back to `NESHAN_API_KEY`); there is no public-demo fallback. `fake` uses fixtures only with `DEV_PAGES=1` and `MAIL_MODE=mock`. `--profile own-search` plus `http://photon:2322` runs your own Photon (docs/self-hosting.md). |
| Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | `npx web-push generate-vapid-keys`. Desktop Chrome on `localhost`, an Android emulator or a USB phone with `adb reverse`: docs/phone-notifications.md, "Test without production". An iPhone needs HTTPS (#131). |
| Scheduler | `CRON_SECRET` | `npm run smoke` only checks the route is protected. Trigger a real send by hand with `curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3100/api/cron/reminders`; it mails every user in the staging database. |

## Smoke

`scripts/smoke.mjs` prints one line per check: `PASS`, `FAIL`, `SKIP` (the key for it is not set) or `MANUAL`
(not reachable over HTTP; the line says what to click). Exit code 1 on any `FAIL`. Paste the output in the PR
under "How verified". The `verify-bahamberim` skill says when it is required.

## BoxAPI Instagram share trial

The receiver accepts `POST /api/webhooks/boxapi`. It counts [shared Reels and posts](https://boxapi.ir/docs/instagram/dm/webhook-shared-content/) and never fetches a link, sends a reply or saves a place. A title can be unrelated to the venue.

### Local check

Use an isolated stack as above. Before starting it, set `BOXAPI_ACCOUNT_ID=boxapi-staging` and set `BOXAPI_WEBHOOK_SECRET` to a new throwaway random value in the ignored `.env.staging`. Use the same loopback port for both checks. The example uses `APP_PORT=3280` in `.env.staging`. If you choose a different port, change `BASE_URL` below to match. Run these commands after the stack is healthy.

```sh
BASE_URL=http://127.0.0.1:3280 npm run smoke
node --env-file=.env.staging scripts/smoke-boxapi.mjs
docker compose -f docker-compose.yml -f docker-compose.staging.yml --env-file .env.staging logs --since 2m app
```

The script uses the local app port only. Expect an empty 401 for a changed byte and empty 200 responses for the signed event and its retry. Each run should generate two `BoxAPI share trial` log entries. The first adds one each to `events`, `reels`, `links` and `titles`. The second adds only one to `retries`. Check that the synthetic title, link and event ID are absent. These requests exercise the local receiver only.

### Opt-in venue suggestions

The default receiver still counts shares only. For the isolated prototype, use the throwaway settings above,
set `BOXAPI_VENUE_IMPORT=1` and restart the staging app. Set `PLACE_SEARCH_URL=fake` for fixture results
with mock mail and development pages. Do not expose this stack publicly or copy a live signing secret.
Run `npx playwright test e2e/instagram-import.spec.ts` to exercise the separate disposable browser fixture.

1. Open a list where you can add places. Under **افزودن جا**, choose **از اینستاگرام اضافه کن**.
2. On an authorized connected test deployment, send only your own code to `@bahamberim.app` as a DM.
   Share one Reel or photo post from the same sender after the code. Return and tap **بررسی پیام**.
   The code is valid for five minutes. Cancel or request a new code to replace it.
3. Edit the proposed name or type it if there was no clear name. Only an explicit search sends the reviewed
   query to the configured map service. Choose the correct result, check the address and save in the regular form.
   Cancel to leave the list unchanged. No Instagram reply is sent.

Use one Node worker. The pairing lives only in memory and disappears on restart. The worker keeps a code digest,
user and list IDs, and a proposed search until expiry or replacement so a failed read can be retried.
A separate bounded record keeps a sender digest and latest accepted message timestamp for five minutes
after a code or share, including after cancellation. This prevents a delayed code from reactivating an older pairing. No raw captions, sender IDs, media or private links go into the list or logs.
The title can name the wrong place. There is no venue verification or automatic save. Missing sender or
timestamp prevents pairing. If delivery is out of order, start again with a fresh code.
Remove the flag and restart to return to count-only mode. This prototype does not extend the trial.

### Background import measurement

Use a disposable single-worker stack with the synthetic pairing procedure above. Set
`PRODUCT_EVENTS=1`, `BOXAPI_VENUE_IMPORT=1` and `INSTAGRAM_FEEDBACK=aggregate`.
The last setting defaults to `off`. The `review` setting also requires independent public
visibility evidence and authorized reviewers. Neither is available in the live adapter.
See [ADR 0010](adr/0010-instagram-import-measurement.md).

Repeat the signed share and check it twice. Change the suggested query, select a search result
and save. Compare the ordinary flow with `INSTAGRAM_FEEDBACK=off` using a fresh pairing.
There should be no extra steps or messages. After the response, inspect only the counters.

```sh
docker compose -f docker-compose.yml -f docker-compose.staging.yml --env-file .env.staging exec -T db psql -U bahamberim -c "select version, metric, total from instagram_counts order by version, metric"
```

Expect one attempt while enabled and no additional counts while off. The server-side
`importReport(db)` groups totals by rule version. Divide suggestions by attempts for coverage,
edits by searched for first-query changes, and save categories by saved for the mix of completed
imports. Map failures and empty results can occur on the same attempt. Each counts at most once.
A missing save includes incomplete, expired and unobserved completions. Never report these rates
as correctness. Do not put real media, credentials or message contents in a report.

### Live evaluation ([#279](https://github.com/AMohammadzadeh/bahamberim/issues/279))

1. Keep the trial off until review and owner approval. Use a single worker and expose only the webhook path through an approved HTTPS endpoint. Never expose the mock authentication stack, log request bodies or headers, or use a public request inspector.
2. Review BoxAPI’s inbox permissions and retention with the account owner. Use the dedicated test account and a same-domain login redirect. Stop if company documents or payment are required. Enable the [BoxAPI webhook secret](https://boxapi.ir/docs/instagram/dm/webhook/). Set the two server-only variables to the connected BoxAPI account UUID and the generated webhook secret, distinct from the API key. Restart the receiver. The route returns 404 if either is blank. Keep clocks synchronized for the five-minute signature window.
3. Record the trial start and expiry. Send one known public photo post as a separate control before counting Reels. BoxAPI documents `ig_reel` in the shared-content example. Verify the assumed `ig_post` type using the control and report it as unconfirmed if no post is counted. In a quiet test window, send 20–30 public restaurant and café Reels one at a time with permission. Include tagged and untagged places and Persian or absent titles. Record only counts. Sum log fields over the window. Compare `reels` with the number sent. Count `posts` separately. For link and title coverage divide `links` and `titles` by total attachments (`reels` + `posts`). Links are syntactically valid Instagram permalinks. Titles are nonblank. Neither proves a location. Score venue accuracy separately by checking the source against an independently confirmed venue. Report unavailable matches as unknown.
4. An event may contain several attachments. Retry detection uses up to 1,024 account and event ID digests in one process, expired on subsequent deliveries after ten minutes. Restarts, eviction or multiple workers can double count. Repeat interrupted runs. Ignore unrelated messages, echoes and other accounts when evaluating delivery. Never publish raw payloads or private identifiers.
5. Disconnect BoxAPI before the earlier of the provider expiry or seven days after activation, even if the sample is incomplete. Clear both settings, restart the receiver, confirm an empty POST returns 404, revoke the provider secret and remove the HTTPS exposure. Keep only the aggregate report.

## In CI: the `staging-smoke` job

`.github/workflows/ci.yml` runs the same stack on every PR that touches an integration file or a risky
path from the merge-pass section 2 table (migrations, auth, mail budget, `src/lib/core/**`, deploy files),
and nothing otherwise; test files alone never trigger it. `scripts/staging-smoke-gate.mjs` holds the file
map (`AREAS`) and the secret each area needs (`SECRETS`); the job fails naming any secret that is empty,
which is the owner's cue to provision the service. The secrets live in the repository's Actions settings,
never in the repo:

| Secret | Fills | Needed when the PR touches |
| --- | --- | --- |
| `STAGING_NESHAN_API_KEY` | `NESHAN_API_KEY` | search provider, map |
| `STAGING_NESHAN_SEARCH_API_KEY` | `NESHAN_SEARCH_API_KEY` (and turns `NESHAN_SEARCH=1`) | same |
| `STAGING_NESHAN_MAP_KEY` | `NEXT_PUBLIC_NESHAN_MAP_KEY` | same |
| `STAGING_SENTRY_DSN` | `SENTRY_DSN` (Compose passes it to the image as the `NEXT_PUBLIC_SENTRY_DSN` build argument) | instrumentation, scrubber, reporter |
| `STAGING_PLAUSIBLE_HOST` | `PLAUSIBLE_HOST` | analytics (once #54 lands) |

Map-link import reads public provider share data and runs through the `core` area without Neshan API keys. Changes to the search provider or map component still require their staging keys.

Mail runs in `mock` mode and VAPID keys are generated per run, so `smtp.ts` and `push-sender.ts` changes
run the stack without a secret. Migrations, auth, core and deploy changes need no secret either.

This is a build-and-configuration smoke of the stack with staging keys: it proves the image builds, boots
and the configured keys are accepted. It is not real-service verification. The job cannot send real mail
or reach a phone, and the GlitchTip and Plausible delivery probes are not in `scripts/smoke.mjs` yet, so
those stay `SKIP` or `MANUAL` lines. The manual real-service checks in `verify-bahamberim` section 6 are
still required, done on a laptop stack.

## What Docker cannot tell you

- Liara builds on Linux with its own npm version; lockfile problems (docs/liara-deployment.md) only show there.
- No HTTPS, so cookies are not `Secure`, service workers and push behave differently on a phone, and anything
  tied to the production domain (DKIM, SPF alignment, `APP_URL` in links) is only proven in production.
- Network position: Liara reaches Iranian services (Neshan, Netafraz) from inside Iran; your laptop may not,
  or may be blocked the other way. A timeout here is not proof of a bug there.
- Resources: production is 1 GB RAM / 1 CPU; Docker Desktop has more, so slow paths can hide.
- Database: fresh and empty on every `down -v`; migrations run on start. Production data shape (old rows,
  nulls) needs a restored backup, which has never been exercised (#15).

## Google map-link release acceptance

Laptop and CI checks do not establish Google access from Liara's network. After an
owner-authorized deployment containing the Google place resolver, open a shell in
`baham-berim` with the installed Liara CLI's `app:shell` command (see the
[deployment skill](../.agents/skills/liara-deploy/SKILL.md)) and run this read-only
probe. It makes one bounded request, requires the selected Gandhi Shopping Center
record and its Tehran coordinates, and prints no credentials, headers or response
body. Node is included in the app image; curl is not required.

```sh
node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
const id = '0x3f8e06b8d80f0537:0xf168457319af33d2';
const url = new URL('https://www.google.com/maps/preview/place');
url.search = new URLSearchParams({ authuser: '0', hl: 'en', pb: `!1m1!1s${id}` }).toString();
const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(6000) });
assert(response.ok, `Google place lookup failed: HTTP ${response.status}`);
assert(response.body, 'Google returned no response body');
const chunks = [];
let bytes = 0;
for await (const chunk of response.body) {
  bytes += chunk.byteLength;
  assert(bytes <= 2_000_000, 'Google response exceeded the size limit');
  chunks.push(chunk);
}
const data = JSON.parse(Buffer.concat(chunks).toString('utf8').replace(/^\)\]\}'\s*/, ''));
const place = data?.[6];
assert(Array.isArray(place) && place[10] === id, 'Google did not return the requested place');
const coordinates = place[9];
assert(Array.isArray(coordinates), 'Google returned no selected-place coordinates');
const [, , lat, lng] = coordinates;
assert(Number.isFinite(lat) && Number.isFinite(lng), 'Google returned invalid coordinates');
assert(Math.abs(lat - 35.7487048) < 0.0002 && Math.abs(lng - 51.4126417) < 0.0002,
  'Selected place is outside the expected Gandhi Shopping Center location');
console.log(JSON.stringify({ ok: true, status: response.status, lat, lng }));
NODE
```

Record the sanitized result, time and deployed release in the deploy note. A consent
redirect, 403, timeout or mismatched record fails this check; do not count laptop
success as production acceptance. Complete the actual pasted-link UI check using
an authorized account within the deployment's verification scope. This procedure
authorizes no deployment, configuration change or production test-data creation.
