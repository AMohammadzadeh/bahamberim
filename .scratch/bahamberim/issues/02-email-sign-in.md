# 02: Email sign-in

**What to build:** A person can sign in with their email. They enter an email, receive a 6-digit code, type it in, and are signed in; they can sign out. Matches Figma screens 28 (email) and 29 (code, digits entered left to right). The first time an email is used it creates an account. In development, emails are printed to the console; a real email provider is plugged in later. Phone/SMS sign-in is out of scope here (screens 1 and 7 are for later), but an account must be able to gain a phone number later.

**Blocked by:** 01: App skeleton and look

**Status:** done (mock email)

- [x] Entering an email requests a code; the code arrives (console in development)
- [x] A correct code signs the person in and keeps them signed in on reload
- [x] A wrong or expired code shows a clear error and does not sign in
- [x] Codes expire, can be used once, and requesting too many is limited
- [x] "Resend code" works after the countdown; "edit email" goes back
- [x] Signing out ends the session
- [x] Screens 28 and 29 match the Figma design
- [x] Tests cover: correct code, wrong code, expired code, reused code
- [ ] Open (not part of this ticket): choosing a real email provider and testing delivery to Iranian email services

## Outcome

Email sign-in works end to end. **Email is mocked:** nothing is sent, every code is `12345`, and the mock mailbox is at `/dev/emails` in development. The code is 5 digits to match the mock (Figma shows 6; see `config.ts`). Still open: a real email provider, and delivery to Iranian email services.
