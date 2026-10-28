# 22: Username and password sign-in until email and SMS are ready

**What to build:** Next to the email code, a person can sign up and sign in with a username and password, behind a switch. Accounts made this way have no email, can add and verify one later, and then keep the same account and lists. Email sign-in, sessions and email sending are unchanged.

**Blocked by:** None

**Status:** done (not deployed)

- [x] A feature switch (`PASSWORD_LOGIN`) turns it on and off; off means the server refuses it too
- [x] Sign-up (name, username, password) and sign-in screens, linked from the email sign-in screen, keep the `next` address for invites
- [x] Passwords stored only as salted scrypt hashes; length and common-password rules
- [x] Attempts limited per username and per address; wrong password and unknown username look the same
- [x] Additive migration (`0002_password_login`) after Codex's `0001`; existing users and sessions untouched
- [x] A username account can add an email in My account; only a correct code attaches it; an address that belongs to another account is refused and nothing is merged
- [x] After adding an email, the email code signs into the same account and lists
- [x] Accounts without an email get no reminder or place-added email and nothing breaks
- [x] Tests: unit (hashing, rules, sign-up, sign-in, limits, email attach, no-merge, switch) and an end-to-end flow
- [ ] Open: no password reset and no "change password" screen; an account with a forgotten password can only be reset by hand
- [ ] Open: nobody has tried this on the deployed site; it is off by default in production and must be switched on with `PASSWORD_LOGIN=1`

See `docs/password-login.md`.
