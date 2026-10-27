# 07: Filters and "pick one for us"

**What to build:** On a list, members can filter by type, priority and status (not yet / visited / all). Distance filtering shows up once places have coordinates (ticket 11); until then the distance control is hidden. A "pick one for us" button chooses one place at random from the filtered not-yet places and shows it as a big card with "let's go" and "another one". Matches Figma screens 18 (filters) and 15 (pick one).

**Blocked by:** 05: Add a place by hand, view it, edit it, delete it

**Status:** done

- [x] Filters by type, priority and status change the list immediately and can be cleared
- [x] The button label on the filter sheet shows how many places match
- [x] "Pick one for us" only picks from places that match the current filters and are not yet visited
- [x] "Another one" picks a different place when more than one matches
- [x] With nothing to pick, a friendly message explains why
- [x] Higher-priority places are picked more often (proposed: weighted pick; confirm in review)
- [x] Screens 18 and 15 match the Figma design
- [x] Tests cover: filter combinations, the pick never returns a visited or filtered-out place

## Outcome

Filters (type, priority, status, nearest) with a live match count, and "pick one for us" weighted high 3 / normal 2 / low 1 (confirm in review). The distance filter uses the browser's location; the location stays on the phone.
