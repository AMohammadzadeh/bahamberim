# Notification delivery

Authenticated mutation actions schedule place notification work with Next.js `after()` after
the database write. Add, delete, and visit status changes (including editing/removing a visit
and reopening a place) use the same path. Editing place details has no notification event.
Standalone core callers await delivery unless they explicitly install a scheduler.

Recipient membership and channel preferences are read when the deferred job runs. Existing
SMTP budget checks still apply at delivery; login mail is never routed through this scheduler.
Failures are logged without recipient addresses and cannot change the saved action result
or prevent its product event from being recorded. A failed recipient does not stop attempts
for the remaining members, except when the mail budget is exhausted (`rate_limited`).

This is best-effort in-memory work, not a durable outbox. Under `next start`, graceful
`SIGTERM`/`SIGINT` shutdown drains pending `after()` callbacks before exiting. A crash, forced
termination before draining finishes, or a runtime duration limit can lose pending notifications.
Liara's drain grace period has not been verified, so deployment-time completion is not guaranteed. No automatic activity-mail retry
is made: a failed SMTP promise may mean the server accepted the message before disconnecting.
A client should use the successful save response; repeating an add request remains a new add.
The queue never replays mutations.

Weekly reminders remain awaited by cron so the caller receives delivery counts. The weekly
claim is released only for a local `rate_limited` refusal, allowing a later scheduled run to
try again. Other errors retain the claim until normal weekly eligibility, since acceptance
is ambiguous; this trades a possible missed reminder for avoiding immediate duplicate sends.
Each failure is counted and logged and does not stop later recipients.
