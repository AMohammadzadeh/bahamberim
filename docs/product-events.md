# First-party product events

Issue [#25](https://github.com/AMohammadzadeh/bahamberim/issues/25) defines the event contract. This database is the analytics source; no Plausible, Umami, advertising SDK or external analytics endpoint is used. Collection is **off by default**. Activation and the production-only acceptance check live in [#174](https://github.com/AMohammadzadeh/bahamberim/issues/174).

Set `PRODUCT_EVENTS=1` only in an isolated test environment until the owner has approved the privacy/cookie disclosure. Production activation also requires the normal migration/configuration `go` and an authorized deployment. Leaving it unset or `0` records no events and issues no analytics cookies. Existing cookies are ignored while off and expire on their normal schedule.

## Event contract

The discriminated schema in `src/lib/product-event.ts` is the allowlist. Every row has an event ID, type, timestamp, nullable account/list IDs, nullable browser/session IDs, nullable acquisition context and typed `props`. Core functions emit after success; request adapters schedule writes through Next `after()`, outside the response path. Failed writes and scheduling failures produce a fixed diagnostic without SQL parameters or content. Events are best effort: a process crash, database outage or deletion before a deferred insert can lose rows. This is operational analytics, not an audit log or a transactional outbox.

| Event | When it is emitted | Allowed properties |
| --- | --- | --- |
| `session_started` | First rendered landing in an acquisition session; repeated layouts deduplicate by session ID | none |
| `list_created` | List transaction commits | none |
| `invite_page_opened` | Authorized member displays the invite screen | `source` is list_header, settings, empty_seat, first_place_sheet (reserved) or other |
| `invite_shared` | Clipboard write succeeds, native share resolves or QR intersects the viewport | invite ID and `method` of copy, share_sheet or qr_shown |
| `add_opened` | Member enters a new add attempt | `entry` is tab, empty_state, joiner_row (reserved) or other, plus `joiner` boolean |
| `add_abandoned` | Next observed navigation leaves an unsaved attempt | `last_step` is search, search_no_results, link, pin or form, plus `joiner` boolean |
| `invite_created` | A new link is stored; reusing an active link emits nothing | invite ID |
| `invite_opened` | A valid public preview is loaded by an anonymous visitor or signed-in non-member; current members and invalid, expired or cancelled links emit nothing | invite ID |
| `invite_accepted` | A new membership is inserted; retrying an existing membership emits nothing | invite ID |
| `place_added` | A place is saved and its existing notification step succeeds | place ID and `method`: manual, search, map or link |
| `pick_tapped` | Authorized pick completes, including an empty result | selected place ID or null |
| `visit_recorded` | A visit is saved and status recalculation succeeds | place ID, visit ID |
| `want_changed` | An activated organic want changes level, or add/go-again selects the actor's ordinary want, after its transaction commits; exact retries, stale deliveries, unchanged levels, membership cleanup and imported conversion emit nothing | place ID, `level`: none, ordinary or strong |

There is no `invite_sent`: creating/copying a link does not prove it was sent. Core invite acceptance uses an internal preview reader and does not manufacture another open. Recorded public previews have `user_id = null`, even when signed in. The request adapter passes the authenticated viewer to core so previews by current members (including the inviter) emit nothing; signed-out members cannot be distinguished from new visitors. They can be counted without a browser ID; browser correlation is needed only for the conversion denominator. Link-preview bots and Next prefetch requests do not record events, to the extent they identify themselves in headers. Bot detection is not a guarantee of human traffic.

`withProductEvents` supplies an isolated recorder for each request; `recordEvent` is the single typed core interface. Calls outside an instrumented request have no recorder. Tests install the real recorder and explicitly drain its deferred jobs. The first landing and core actions record server-side. A small first-party callback reconciles landing sessions on client navigation, where Next reuses the root layout; it accepts no event payload, reads validated cookies and deduplicates by session ID. Blocking this callback can omit those client-navigation landings but does not prevent server-side core action events. Normal privacy/browser restrictions can still prevent browser correlation.

## Attribution and privacy

The server sets `bb_visitor`, a random UUID identifying a browser profile, for 90 days. It is not an authentication credential or a verified person. Another device, cleared cookies, blocked cookies or cookie expiry creates a new identity. Account IDs on signed-in events permit account-level analysis. Do not infer that a browser ID represents one person.

`bb_acquisition` holds a random session ID, start time and sanitized landing attribution for a fixed 30 minutes. It survives sign-in and navigation without being replaced by internal referrers. A different tagged campaign starts a new acquisition session with the same browser ID. After expiry a new session captures the new landing, including direct/unknown traffic. Direct return sessions do not silently inherit the old campaign; join events can be connected to earlier sessions through their browser ID for a separate first-touch analysis. Campaign cookies and request headers are untrusted attribution hints, never authorization inputs.

Both cookies are HttpOnly, SameSite=Lax, path=/, host-only and Secure when the configured public `APP_URL` uses HTTPS. This public origin also identifies internal referrers, independent of the internal request origin behind TLS termination. The browser cookie is not renewed on every request. No fingerprinting, IP address, user-agent string, exact location, ad click ID, raw referrer URL, arbitrary pathname, query string or fragment is stored. Referrers retain only an external DNS hostname. Known routes replace private IDs/tokens with route patterns; other paths become `/other`.

Only `utm_source`, `utm_medium` and `utm_campaign` are accepted. Values are lowercased ASCII labels, begin with a letter, and contain at most 64 letters/digits/underscores/hyphens. Invalid values are discarded; unknown properties are rejected. These restrictions reject emails, phone-number-only values and URLs, but cannot prove an opaque label is non-personal. Operators must use campaign labels such as `instagram`, `paid_social`, `autumn_2026`, never identifiers or secrets. Event properties contain IDs and fixed enums only, never names, emails, phone numbers, invite/session tokens, list/place names, notes or source URLs.

Account/list foreign keys use `ON DELETE SET NULL`, so analytics does not block permanent deletion. Browser IDs and anonymous event counts remain; property IDs are not foreign keys. This does not implement account deletion (#7), event retention or cleanup (#11). Do not describe the data as fully anonymous or automatically purged in the privacy policy.

Example campaign link: `https://baham-berim.ir/?utm_source=instagram&utm_medium=paid_social&utm_campaign=autumn_2026`.

## Phase gates

Run `psql "$DATABASE_URL" -f scripts/phase-gates.sql` on an authorized database connection, or load the SQL into a local query tool. Use read-only access for analysis. The file returns counts and both Phase 1 measures:

- Invite-to-join conversion: distinct browser/invite pairs that joined after their first valid open, divided by distinct browser/invite pairs that opened. Repeated views and repeated membership requests do not inflate the numerator. The target is above 40%. Opens without a browser ID are reported separately and excluded from this ratio; cross-device or cookie-cleared joins cannot be correlated. Shared link creation is not the denominator.
- Join-to-first-place: `joins_with_place_under_3_minutes_percent` is the activation headline: the percentage of **all** joined account/list pairs that added a place in under 180 seconds. Joiners without an addition stay in this denominator. The completion-only `median_join_to_first_place_seconds` is a diagnostic, not proof that the gate passed: it measures median elapsed seconds from each account/list's first accepted invite to its first subsequent place addition to that same list by that same account. The recorded Phase 1 target is a median below 180 seconds; this completion-only median cannot establish that target for all joiners. No percentage threshold is prescribed here. Also read `joins_with_place`, `joins_without_place` and `joins_with_place_under_3_minutes`; a fast median among one completed join does not establish broad activation. List creators are not invite joins. An empty cohort returns null for both measures. A cohort with no additions returns a null completion-only median and 0% activation.

The query covers all collected history. Choose a reporting cohort deliberately before comparing periods; do not apply an arbitrary end-date to additions and accidentally treat later completion as a permanent non-conversion. Cookie changes, repeat joins after leaving, deleted relational IDs and best-effort writes limit interpretation. The table is suitable for later local dashboards; this ticket adds no dashboard.

## Measuring first actions

With collection enabled, the add flow stores the existing account and list IDs, a step enum and an expiry in memory. On pagehide the tab checkpoints these fields in `sessionStorage` under `bahamberim:add-attempt`. The next document consumes the checkpoint immediately so a new tab cannot inherit a live attempt. The app ignores expired state after 30 minutes without observed activity and clears it on the next check. Moving between add screens, reloading or failing validation continues the attempt. A successful save clears that tab before navigation. Departure consumes the attempt once. Switching accounts cannot attribute it to another member. A closed tab, expired attempt, blocked storage or lost request can leave the outcome unknown. Abandonment is best effort. No search string, link, place name, new cookie or persistent identifier is sent. The server checks the signed-in actor, current permissions and active invite. Non-creator memberships come from invitation acceptance.

Run the following in one read-only psql session. Substitute the actual rollout timestamp and complete private arrays of test users, lists (including their anonymous invite traffic) and visitors. These examples are synthetic. QA campaign exclusions also apply to the existing gates.

```sql
BEGIN READ ONLY;
SET LOCAL funnel.rollout = '2030-01-01T00:00:00Z';
SET LOCAL funnel.qa = '{"users":["test-user"],"lists":["test-list"],"visitors":["test-browser"]}';
\i scripts/phase-gates.sql
ROLLBACK;
```

Without a rollout timestamp, `activation` is null. With it, read opened_lists / created_lists, shared_lists / opened_lists and adding_pairs / invited_pairs. Each creator/list or invited account/list pair counts once in order after rollout. Sharing counts successful copy or native completion after opening, never QR display or cancellation. It cannot confirm delivery. For joiners, add_attempts counts openings including retries as new attempts after departure. The step percentages divide by observed_exits, not openings or people. Empty denominators give null. Best-effort writes may arrive out of order or be missing.

## Verification and activation

`src/lib/core/events.test.ts` runs the migrated real database through successful and rejected core operations, storage/scheduling outages, physical deletion and known gate fixtures. `src/lib/analytics-proxy.test.ts` checks off mode, cookie security, forwarding, prefetches and returning browsers. `e2e/product-events.spec.ts` carries a campaign through real sign-in/list creation and a new session. The end-to-end server enables collection only on its disposable database.

The earlier rollout is recorded in #174. The owner approved the additional disclosure in #234. After deployment, use test accounts and a tagged link, run the invite/join/place/pick/visit funnel, inspect rows and gate results, and record the deployed release plus redacted counts in #174. A local PGlite run or Docker staging run does not satisfy the production check.
