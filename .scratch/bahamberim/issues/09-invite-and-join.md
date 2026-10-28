# 09: Invite and join

**What to build:** A member can create an invite link for a list. Someone who opens the link sees who invited them and a preview of the list (Figma 14), signs in or signs up with their email, and becomes a member. Links expire (proposed: 7 days, confirm in review) and can be cancelled and replaced. The list settings show all members and their roles (creator or member). There is no limit on members. Matches Figma screens 9 (invite), 14 (join) and the members part of 8. Sharing buttons (Telegram, Eitaa, SMS) use the phone's share sheet.

**Blocked by:** 04: Create and see lists, 02: Email sign-in

**Status:** done

- [x] A member can create an invite link and copy or share it
- [x] Opening a valid link shows the inviter and a list preview, then asks the person to sign in
- [x] After signing in through the link the person is a member and sees the list
- [x] An expired or cancelled link shows a clear message and does not add anyone
- [x] Cancelling a link and making a new one invalidates the old one
- [x] The members list shows everyone with their role
- [x] Screens 9 and 14 match the Figma design
- [x] Tests cover: valid link, expired link, cancelled link, joining twice does nothing, existing account and new account both join
- [x] Decided: invite links use `APP_URL` and the real domain is `baham-berim.ir` (bought 2026-10-27); `bahamberim.app` in the design is only a placeholder. Setting `APP_URL` on the server belongs to ticket 17

## Outcome

Invite link (7 days, cancel, renew), join page with preview, sign up through the link joins automatically, member list, leave/remove. Sharing: system share sheet plus Telegram, Eitaa and SMS links (the Eitaa share address format was not verified). Invite domain is whatever `APP_URL` is; `bahamberim.app` in Figma is a placeholder.
