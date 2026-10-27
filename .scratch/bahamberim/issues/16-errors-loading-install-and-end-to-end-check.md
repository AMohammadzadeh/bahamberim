# 16: Errors, loading states, home-screen install, end-to-end check

**What to build:** The finishing pass that makes the product feel dependable. Every screen has a loading state and a friendly error state when the server cannot be reached (Figma 27), without losing what the person typed. The app can be added to a phone's home screen and opens like an app. A small number of end-to-end checks run the main flow on a phone-sized screen.

**Blocked by:** 06: Mark "we went" and visited history, 07: Filters and "pick one for us", 10: Permissions, 12: Map view, 13: Add a place by pasting a map link, 14: Add a place by dropping a pin

**Status:** done

- [x] Every screen shows a loading state while waiting and the error screen with "try again" when a request fails
- [x] A form that fails to save keeps its content so nothing typed is lost
- [ ] The app can be installed to the home screen with the product's name and icon (manifest and placeholder icons are in place; **not tried on a real phone**)
- [x] An end-to-end check passes: sign up, create a list, invite, add a place (by hand, by search, by link, by pin), filter, pick one, mark visited
- [x] The same check runs with a second member to confirm permissions
- [x] Screen 27 matches the Figma design

## Outcome

Loading skeleton, friendly error screen with retry, 404 page, installable app (manifest + placeholder icons; no offline mode), and an end-to-end test of the whole main flow with two people plus a reminder test, both passing. Failed saves keep what was typed.
