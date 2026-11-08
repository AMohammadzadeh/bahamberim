# Notification delivery

Authenticated mutation actions schedule place notification work with Next.js `after()` after
the database write. Add, delete, and visit status changes (including editing/removing a visit
and reopening a place) use the same path. Editing place details has no notification event.
Standalone core callers await delivery unless they explicitly install a scheduler.

Recipient membership and channel preferences are read when the deferred job runs. Existing
SMTP budget checks still apply at delivery; login mail is never routed through this scheduler.
Failures are logged without recipient addresses and cannot change the saved action result
or prevent its product event from being recorded.

This is best-effort in-memory work, not a durable outbox. Process termination, deployment,
or the runtime duration limit can lose pending notifications. No automatic activity-mail retry
is made: a failed SMTP promise may mean the server accepted the message before disconnecting.
A client should use the successful save response; repeating an add request remains a new add.
The queue never replays mutations.

Weekly reminders remain awaited by cron so the caller receives delivery counts. The weekly
claim is released only for a local `rate_limited` refusal, allowing a later scheduled run to
try again. Other errors retain the claim until normal weekly eligibility, since acceptance
is ambiguous; this trades a possible missed reminder for avoiding immediate duplicate sends.
Each failure is counted and logged and does not stop later recipients.
