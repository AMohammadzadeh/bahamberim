# Product analytics

Self-hosted Plausible Community Edition. Off unless `PLAUSIBLE_HOST` and `PLAUSIBLE_DOMAIN` are both set; read at run time, so no rebuild.

## How events travel

No browser ever talks to Plausible, and the Plausible tracker script is not loaded. Everything goes out from our server through the [Events API](https://plausible.io/docs/events-api), carrying the visitor's own browser name and network address so Plausible can tell visitors apart without cookies.

- **Server events** are sent by the server action after the core function succeeded.
- **Browser events** are things only the browser sees. It reports them with a beacon to our own `/api/e`, which answers at once and forwards after the response.

The names and allowed properties live in `src/lib/analytics/events.ts`.

| Event (Plausible goal) | Sent by | Means |
| --- | --- | --- |
| `pageview` | browser | A screen was shown |
| `list_created` | server | A list was created |
| `invite_sent` | browser | The link was copied, shared, or a messenger button tapped. Whether it arrived is unknown |
| `invite_opened` | browser | A valid invite screen was really shown. Link-preview bots run no script, so they do not count |
| `invite_accepted` | server | A signed-in person joined through a link. Someone already in the list counts too |
| `place_added` (`method`: `search`, `link`, `pin`, `manual`) | server | A place was saved |
| `pick_tapped` | browser | The pick screen was shown, once per arrival |
| `visit_recorded` | server | A place was marked visited. Editing a visit does not count |

Paths are sent with every word that is not a known route word replaced by `_id_`, with no query string or fragment. A new route shows as `_id_` until its words are added to `PATH_WORDS`.

## Setting up the dashboard

1. Add the site with the same value as `PLAUSIBLE_DOMAIN`.
2. Under Site settings → Goals, add one custom-event goal per event above, spelled exactly. Plausible records events without a goal but does not show them, and does not backfill.
3. Add `method` as a custom property so `place_added` can be broken down by it.
4. Run one pass through the whole funnel and check every goal appears.

## Reading the Phase 1 gates

Community Edition has [no funnels](https://plausible.io/self-hosted-web-analytics); they are Cloud-only.

- **Invite-to-join conversion above 40%:** in the Goal Conversions panel, for one date range, unique visitors of `invite_accepted` divided by unique visitors of `invite_opened`. This is a ratio of two counts, not a tracked path. Plausible's visitor identity changes daily and with the network, so someone who opens today and joins tomorrow counts on both sides, as two visitors.
- **Join-to-first-place under 3 minutes:** cannot be read from Plausible. It shows counts, not the time between one person's two events, and it deliberately holds no user ID. It needs the database: `memberships.joined_at` against that person's first place. That is the job of the server-side events table (#25).
