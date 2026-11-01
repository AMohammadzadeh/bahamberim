# Self-hosting

**Status: written, not yet run.** There was no server and no running Docker engine while these files were
made. The compose file passes `docker compose config`; nothing else here has been executed. Expect to fix small
things on the first real deploy, and tell whoever does it to read this first.

## What runs where

One Linux server with Docker and Docker Compose. Four things always run:

| Service | Job |
| --- | --- |
| `app` | the website (Next.js) |
| `db` | Postgres, data in the `pgdata` volume |
| `caddy` | HTTPS in front of the app (gets and renews certificates by itself) |
| `backup` | a compressed copy of the whole database every day into `./backups`, kept 14 days |
| `reminders` | calls the app once a day; the app sends each person at most one weekly reminder per 7 days |

Two optional services (profiles) supply production place search and replace the public map tile server — see below.
Without a configured place-search provider, production returns a search-unavailable error; adding by link or pin
remains available. Only development/test defaults to Photon's public demo. Explicit public demo URLs are also
rejected in production. `PLACE_SEARCH_URL=fake` is reserved for isolated tests, never a public deployment.

A server with 2 GB RAM is enough for the four always-on services. The optional place search needs about 2–3 GB
more; the optional map tile server needs more (see its section) — which is why they are optional.

## First deploy

1. Point the domain's DNS at the server. Install Docker and Docker Compose.
2. Copy this folder to the server. Copy `deploy.env.example` to `.env` and fill it in
   (`openssl rand -hex 32` makes good secrets). Keep `MAIL_MODE=mock` only for a private trial: it means anyone can
   sign in as any email with the code 12345.
3. `docker compose up -d --build`
4. Open `https://<your domain>/api/health` — it should answer `{"ok":true}`. The database is created and migrated
   on the first request.

### Updating

```bash
git pull   # or copy the new files
docker compose up -d --build
```

The database is kept (volume `pgdata`); migrations run on start.

### Backups

`backup` writes `./backups/bahamberim-<date>.sql.gz` daily. **Copy that folder off the server** (another machine or
cloud storage) — a backup on the same disk does not survive the disk. To restore:

```bash
docker compose stop app
gunzip -c backups/bahamberim-<date>.sql.gz | docker compose exec -T db psql -U bahamberim bahamberim
docker compose start app
```

Try a restore once on a spare machine before you rely on it.

## Place search from OpenStreetMap (optional provider)

The app asks a [Photon](https://github.com/komoot/photon) server for places. A ready-made Photon database for
Iran is published by GraphHopper (≈440 MB, built July 2025):

```bash
mkdir -p photon && cd photon
wget https://download1.graphhopper.com/public/extracts/by-country-code/ir/photon-db-ir-latest.tar.bz2
tar -xjf photon-db-ir-latest.tar.bz2          # creates photon_data/
# the Photon program (needs Java 21, the compose file runs it in a Java image):
wget -O photon.jar https://github.com/komoot/photon/releases/download/<version>/photon-<version>.jar
```

Then `docker compose --profile own-search up -d` and set `PLACE_SEARCH_URL=http://photon:2322` in `.env`.
Recreate the app after changing its runtime environment so it receives the URL.

The alternative on Liara is an activated Neshan Search service: leave `PLACE_SEARCH_URL` unset and configure
the server-only `NESHAN_SEARCH_API_KEY` and `NESHAN_SEARCH=1`. Keep the reverse-geocoding key in
`NESHAN_API_KEY` and the website map key in `NEXT_PUBLIC_NESHAN_MAP_KEY`: they can have different service
permissions. An unset/blank Search key falls back to `NESHAN_API_KEY` for existing installations whose key
supports both services. A configured Photon URL takes precedence over Neshan for both search and reverse lookup.
With no Photon URL and `NESHAN_SEARCH` unset or `0`, `NESHAN_API_KEY`
continues to provide reverse lookup only; production search stays unavailable. Provider failures never fall
back to the public demo. Map-provider settings do not activate place search.

**Activation gates for issue #2:** the owner must choose an activated Neshan service or a provisioned Photon
instance before changing production configuration. For Neshan, confirm the support-ticket activation for the
selected Search key, allowed usage and budget before enabling it. For Photon, provision resources, compatible
Iran data and a reachable endpoint first; the setup above has not been run. Follow the deployment skill for
the authorized production change. After deployment, verify search from an Iranian network and inspect server
outbound-request logs for absence of `komoot.io`. Local mocked tests prove provider selection only; they do not
prove activation, coverage, reachability, or production traffic. No live check is recorded by this change.

**Check before trusting it:** the database is from July 2025 and the newest Photon release is newer. If Photon
refuses to open the data or search finds nothing, use the Photon version from that time, or build a fresh
database yourself from `iran-latest.osm.pbf` ([Geofabrik](https://download.geofabrik.de/asia/iran.html), updated
daily) following Photon's own README. Test with the places from the coverage test: چیز فکتوری, طهران باربیکیو,
فودینو (found in OpenStreetMap) and باروکال, گریل چیز (not in OpenStreetMap — adding by link or pin covers those).

## Map pictures from OpenStreetMap (optional, replaces the public OpenStreetMap server)

The app draws the map with MapLibre from raster tiles at `NEXT_PUBLIC_TILE_URL`. By default that is
`tile.openstreetmap.org`, a free community server that asks users not to depend on it for a real product. A tile
server of your own, using the `overv/openstreetmap-tile-server` image on the same Geofabrik file:

```bash
wget https://download.geofabrik.de/asia/iran-latest.osm.pbf -O iran.osm.pbf
# one-time import (takes a while and needs several GB of RAM and disk):
docker run --rm -v "$PWD/iran.osm.pbf:/data/region.osm.pbf" -v bahamberim_osm_tiles:/data/database overv/openstreetmap-tile-server import
```

Then in `.env`: `TILES_DOMAIN=tiles.example.com` and `TILE_URL=https://tiles.example.com/tile/{z}/{x}/{y}.png`,
point that domain's DNS at the server, and `docker compose --profile own-tiles up -d --build` (the tile address is
baked in when the app is built, so it needs `--build`). **Not tried:** how Persian labels look in that renderer
and how heavy it is for the server. A lighter alternative is vector tiles (Planetiler + PMTiles), which needs a map
style with fonts for Persian; that is a separate piece of work.

Whichever tiles you use, the map keeps showing "© OpenStreetMap" — the licence requires it.

## Email

Set `MAIL_MODE=smtp` and the SMTP variables in `.env.example`. Production defaults to SMTP and fails closed
without credentials. `src/lib/smtp.ts` uses verified STARTTLS on 587 or TLS on 465, 15-second timeouts,
and shared UTC calendar-hour/day budgets stored in Postgres (80/hour and 400/day by default). Notifications
and reminders also stop at their own lower cap (half the shared budget by default, set with
`SMTP_NOTIFICATION_HOURLY_LIMIT` and `SMTP_NOTIFICATION_DAILY_LIMIT`), which keeps the rest for login codes. Failed sends
consume budget too, and SMTP errors are redacted. Real OTP bodies are not stored in the development outbox.
Five-digit codes remain compatible with the existing screens. **Test actual inbox delivery before launch**.

## Costs

Not worked out (deferred on purpose). The pieces that cost money: the server, the domain, an email provider, and —
if used — the SMS provider.
