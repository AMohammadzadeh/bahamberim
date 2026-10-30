# Username and password sign-in

A temporary way in until email and SMS codes are the main one. It sits next to the email code; nothing about email sign-in changed.

## Switch

`PASSWORD_LOGIN=1` turns it on, `0` turns it off. Unset means on everywhere except production, so on the production server it must be set to `1`. When it is off, the screens hide the link and the server refuses sign-up and sign-in. People who made a username account cannot get in while it is off, so keep it on until they have a verified email or phone.

## What it does

- `/signin/password` signs up (display name, username, password) and signs in. The link is under the email form on `/signin`.
- Usernames are 3 to 24 characters: lower-case letters, digits, dot, underscore.
- Passwords are 8 to 128 characters. Very common ones, repeated characters and the username itself are refused.
- Passwords are stored as scrypt hashes with a random salt (`src/lib/core/password.ts`). Wrong passwords and unknown usernames get the same message and take about the same time.
- Attempts are limited per username (8 per 15 minutes) and per address (40 per 15 minutes; 10 sign-ups). Counters live in the database table `auth_throttles`. The address is the `x-forwarded-for` entry added by our outermost trusted proxy (`TRUSTED_PROXY_HOPS` from the right, default 1); `x-real-ip` is not read. The per-username limit does not depend on it. Anyone can lock a username for 15 minutes by guessing at it; that is the price of limiting guesses.
- There is no password reset. A forgotten password can only be reset by hand in the database until an email is attached.

## Keeping the account when email arrives

An account made with a username has no email. In **My account** the person can add one: a code is sent to the address, and only a correct code attaches it. After that the same account also signs in by email code, with the same lists.

An email is never linked because someone typed it. If the address already belongs to another account, attaching it is refused and the two accounts stay separate. Accounts without an email get no reminders and no "place added" emails.

## Database

Migration `0002_password_login` (after Codex's `0001`): `users.email` can be empty, `users.username` and `users.password_hash` are new, and `auth_throttles` is new. Nothing is removed or rewritten.
