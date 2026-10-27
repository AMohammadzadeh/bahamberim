# 06: Mark "we went" and visited history

**What to build:** A member can mark a place as visited ("we went"): choose the date (default today), give 1 to 5 stars, write a note, and say whether they would go again. Visited places leave the "not yet" list but are kept. A visited-history screen shows everything done, with a summary card ("12 places together" by type) and type filters. A visited place shows its past visits (one place can be visited several times), and "go again" returns it to the not-yet list. Matches Figma screens 16, 17 and 10.

**Blocked by:** 05: Add a place by hand, view it, edit it, delete it

**Status:** done

- [x] Marking a place visited records date, stars, note and "go again"
- [x] A visited place no longer appears in the not-yet list unless "go again" is chosen
- [x] The history screen lists visits newest first, with the summary card and type filters
- [x] A place can have several visits; the details screen lists them
- [x] A visit can be edited or removed
- [x] Screens 16, 17 and 10 match the Figma design
- [x] Tests cover: marking visited, several visits to one place, "go again", list queries with and without visited places

## Outcome

"We went" sheet, visit history with summary, several visits per place, edit/remove a visit, "go again". The "other date" choice uses the browser's own (Gregorian) date picker, not a Persian calendar.
