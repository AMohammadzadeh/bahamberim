# 15: Email notifications

**What to build:** The two switches on the profile screen (Figma 22) start working. A weekly reminder email suggests a few not-yet places from the person's lists ("where to go this weekend?"), which answers the problem of forgotten places. A second email tells a member when another member added a place. Both can be turned off, and every email has a way to unsubscribe. Real sending needs an email provider; until one is chosen, emails are printed to the console.

**Blocked by:** 09: Invite and join

**Status:** done (mock email)

- [x] The weekly reminder is sent once a week to people who have it on, listing a few not-yet places, with a link into the app
- [x] People with no not-yet places get no reminder
- [x] When a member adds a place, the other members who have the switch on get an email
- [x] The person who added the place does not get an email about it
- [x] Both switches on the profile work and persist; every email links to unsubscribe
- [x] Tests cover who receives what for each switch combination
- [ ] Open (not part of this ticket): the email provider and delivery to Iranian email services

## Outcome

Weekly reminder (at most one per 7 days, nothing when nothing waits), "partner added a place" email, both switchable, unsubscribe links in every email. The scheduler is `POST /api/cron/reminders` (needs `CRON_SECRET`); the compose file calls it daily (not run). Emails are mocked.
