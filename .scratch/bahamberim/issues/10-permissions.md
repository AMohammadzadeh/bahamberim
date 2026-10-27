# 10: Permissions

**What to build:** Each list has settings (Figma 8) where the creator chooses who can do what, and the app enforces it everywhere. Five rules: add a place, edit places, mark "we went", delete a place, invite a member. Each is "all members", "only the creator" or, for delete, "nobody". Defaults: any member can add, edit and mark visited; only the creator can delete places, invite and remove members or delete the list. The creator can also remove a member and delete the list. Matches Figma screens 8 and 19.

**Blocked by:** 09: Invite and join, 06: Mark "we went" and visited history

**Status:** done

- [x] The settings screen shows the five rules with their current value and lets the creator change each one through the permission picker
- [x] Changing a rule takes effect immediately for everyone
- [x] A person without permission does not see the action, and is refused if they try it anyway
- [x] The creator can remove a member; that person loses access to the list
- [x] The creator can rename and delete the list (with confirmation); other members cannot
- [x] Screens 8 and 19 match the Figma design
- [x] Tests cover every rule for creator, member and non-member, under both values

## Outcome

Five rules per list with the permission picker, enforced in the core and hidden in the UI. Creator can remove members and delete the list; members can leave.
