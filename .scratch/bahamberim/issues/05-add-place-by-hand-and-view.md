# 05: Add a place by hand, view it, edit it, delete it

**What to build:** The core of the product. A member adds a place to a list by typing its name and city, choosing a type and a priority (low, normal, high), and optionally writing a note and keeping the original link (for example an Instagram reel). The list shows places as cards; opening one shows its details. A member can edit a place and delete it. Deleting is soft: a deleted place can be restored for 30 days. Matches Figma screens 5 (place form), 6 (place details), 26 (list with no places) and the home screen. No map or search yet; coordinates are optional here.

The proposed main test point of the whole product lives here: the "add place to list" operation plus the list queries. Tests go through that point, not through screens.

**Blocked by:** 04: Create and see lists

**Status:** done

- [x] A member can add a place with name, city, type, priority, note and original link; only name is required
- [x] The list shows each place as a card with its type icon and priority tag; an empty list shows the empty state
- [x] The details screen shows type, priority, note with who added it and when, and the original link
- [x] A member can edit every field of a place
- [x] Deleting hides the place; it can be restored within 30 days and is gone for good after
- [x] Places belong to one list and are only visible to that list's members
- [x] Screens 5, 6, 26 and the home list match the Figma design
- [x] Tests (through the add-place operation and list queries) cover: adding, editing, soft delete, restore, restore after 30 days fails, outsiders cannot read or add

## Outcome

Add by hand, view, edit, soft delete. Restore: an "undo" toast right after deleting, and a "recently deleted" section in list settings (that section was not in Figma). Tests go through the add-place operation and list queries.
