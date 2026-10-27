# 17: Deploy to the owner's server, with backups

**What to build:** The product runs on a real server the owner can use with their friend. A repeatable way to deploy a new version, a place for the map and place-search services, automatic daily database backups, and a documented way to restore one. Can start as soon as the app skeleton exists and the owner has chosen a server.

**Blocked by:** 01: App skeleton and look, plus an owner decision: which server or hosting provider (not decided yet)

**Status:** files written, not run

- [ ] The app is reachable by a real address over a secure connection, with the sign-in email working
- [ ] A new version can be deployed with documented steps and no manual file copying
- [ ] The database is backed up daily and a documented restore has been tried once
- [ ] The place-search and map-tile services run on the same or a second machine, as sized by their needs
- [ ] The invite-link domain is set to the real domain
- [ ] A short note lists what was chosen and what it costs per month (cost planning itself was deferred by the owner)

## Outcome

`Dockerfile`, `docker-compose.yml`, `Caddyfile`, `scripts/backup.sh`, `deploy.env.example` and `docs/self-hosting.md` exist; the compose file passes `docker compose config`. **Nothing was deployed or built** (no server, Docker engine not running). Still needs the owner's hosting decision, a first real deploy, and a tried restore.
