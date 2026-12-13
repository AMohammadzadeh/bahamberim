# Username and password sign-in

A temporary way in until email and SMS codes are the main one. It sits next to the email code; nothing about email sign-in changed.

## Switch

`PASSWORD_LOGIN=1` turns it on, `0` turns it off. Unset means on everywhere except production, so on the production server it must be set to `1`. When it is off, the screens hide the link and the server refuses sign-up and sign-in. People who made a username account cannot get in while it is off, so keep it on until they have a verified email or phone.

## What it does

- `/signin/password` signs up (display name, username, password, email) and signs in. The link is under the email form on `/signin`.
- Sign-up has two steps. The first checks every field, refuses a taken username and sends the ordinary sign-in code to the email; no account exists yet. The second takes the code and makes the account with the username, password and that verified email together. A wrong code makes nothing. If the email already belongs to an account, sign-up is refused after the code and the accounts are never merged; the person can sign in to that account with the email code instead.
- Usernames are 3 to 24 characters: lower-case letters, digits, dot, underscore.
- Passwords are 8 to 128 characters. Very common ones, repeated characters and the username itself are refused.
- Passwords are stored as scrypt hashes with a random salt (`src/lib/core/password.ts`). Wrong passwords and unknown usernames get the same message and take about the same time.
- Attempts are limited per username (8 per 15 minutes) and per address (40 per 15 minutes; 10 sign-ups). Counters live in the database table `auth_throttles`. The address is the `x-forwarded-for` entry added by our outermost trusted proxy (`TRUSTED_PROXY_HOPS` from the right, default 1); `x-real-ip` is not read. The per-username limit does not depend on it. Anyone can lock a username for 15 minutes by guessing at it; that is the price of limiting guesses.

## Older accounts without an email

Accounts made before sign-up asked for an email have none. In **My account** the person can add one: a code is sent to the address, and only a correct code attaches it. After that the same account also signs in by email code, with the same lists.

An email is never linked because someone typed it. If the address already belongs to another account, attaching it is refused and the two accounts stay separate. Accounts without an email get no reminders and no "place added" emails.

## Forgotten password

`/signin/password/reset` (the link «رمز عبور رو فراموش کردی؟» under sign-in) works for an account whose email is verified: every account made since sign-up asked for one, and older accounts that added one in **My account**.

1. The person types the email. The ordinary sign-in code is sent, with the same limits, whether or not the address is on an account, so the request tells nobody which emails have one.
2. The person types the code and a new password. The general password rules are checked first. Then the code is checked, which spends one of its attempts but does not use it up. Only a correct code leads to the account, looked up by that verified email; only then is the password compared with the username, so nothing about the account is told before the address is proved. A refused password leaves the code usable for a corrected one.
3. If the account has a username, that same account (same id and lists) gets the new password in one transaction that also uses the code up, ends all its earlier sessions, lifts the username lock and starts this device's session. Otherwise the answer is that the email is on no username account: nothing is created, linked or changed.

## Assisted recovery for signed-out accounts without email

After migration `0010_assisted_recovery`, the reset screen offers «ایمیل ثبت نکردم». Support can help establish a first verified inbox. A new inbox proves only access to that inbox.

1. Independently establish ownership through a **pre-existing private channel already tied to the account**. For a personally known user, contact them directly through that established channel and confirm the exact account and a new unused email. A new support chat, a username, a list name, shared membership or a friend's request alone never suffices. If you cannot establish that connection, stop. Never request a password or inbox code.
2. In a private, unrecorded terminal in the checkout with dependencies installed and the intended PostgreSQL `DATABASE_URL` configured, run `node scripts/issue-recovery.mjs`. Enter the verified user ID, matching username and agreed email. Confirm only after checking all three. No web endpoint issues keys. The tool refuses linked accounts and already used addresses.
3. Deliver the key privately to the verified owner through that established channel. Keep it out of tickets, logs, URLs and screenshots. It expires in 30 minutes. Reissuing replaces it. To revoke without replacement, delete only the matching user ID's row from `recovery_approvals` using a parameterized query.
4. The owner selects «ایمیل ثبت نکردم», pastes the key, enters the agreed address, requests a code, and enters that code and a new password on the site. Avoid ordinary email sign-in until finished because it could create a separate account. If the address becomes occupied, restart with an unused one. Never merge accounts.
5. The transaction consumes both proofs, attaches the email, changes the password and replaces all sessions on the existing account. Only a digest of the random key and normalized email is stored with the user ID and expiry. Expired rows are inert and replaced on reissue or removed on account deletion.

## Codes and sessions under parallel requests

- A code is used once. Checking it first spends one attempt in one conditional statement, so parallel guesses cannot pass the limit. Using it up is a conditional update whose row count is checked, so two requests with the same correct code cannot both go on. This applies to email sign-in, sign-up, adding an email and reset alike (`checkLoginCode` and `claimLoginCode` in `src/lib/core/auth.ts`).
- A password sign-in creates its session in a transaction that locks the account row and requires the password hash it verified to be unchanged. A reset changes the hash under the same row lock before ending sessions. So a sign-in that checked the old password while a reset ran either finishes first and has its session ended, or fails.
- Tests: `src/lib/core/credentials.test.ts` orders these requests on PGlite. Real lock waits need separate connections, so `src/lib/core/credentials.pg.test.ts` runs both orders (sign-in holds the lock, reset holds the lock) and the parallel code probes on PostgreSQL. It runs only with `TEST_DATABASE_URL`, a throwaway server it may create databases on (never `DATABASE_URL`); CI's `checks` job provides one, and `scripts/lock-test-mutation.mjs` there proves the sign-in-first test fails without `FOR UPDATE`.

Password sign-in is temporary: once SMS sign-in exists, plan to retire it, after its accounts have a verified email or phone.

## Database

Migration `0002_password_login` (after Codex's `0001`): `users.email` can be empty, `users.username` and `users.password_hash` are new, and `auth_throttles` is new. Nothing is removed or rewritten.
