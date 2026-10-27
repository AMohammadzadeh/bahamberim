# BahamBerim: shared "places we want to go" list

Working name "BahamBerim". Status: draft, two questions still open for the owner (see Further Notes).

## Problem Statement

My friends and I often say "let's go there sometime": a friend sends me an Instagram reel of a cafe, or I mention a restaurant we should try. Then we forget. The real pain shows up later, when we finally ask "where should we go?": the places we once wanted to try don't come back to mind, so we pick from scratch and never visit the ones we had already flagged.

I also want different lists for different people: places I want to go with my girlfriend, with a friend, with my parents. And my companion has to be able to see and use the list too, otherwise it is just my private memory again.

## Solution

A mobile-friendly web app that holds a shared wishlist of places per person or group. When we are deciding where to go, I open the list for that person, filter by type (restaurant, cafe, place to visit), see the higher-priority places first, and browse them as a list or on a map. When we go, the place is marked as visited and stays in the list as a memory instead of disappearing.

Adding a place must be easy. In version 1 that means searching for a place by name, or pasting a map link (such as a Google Maps link), or placing a pin manually, with optional notes and the original link (such as the reel). Version 1 has no LLM. Later versions add an LLM that extracts the place from a reel, link, or text, and Telegram and Instagram bots that let us send a place to the app without opening it. Version 1 is built so those can be added without rewrites.

Version 1 is used by me together with one friend.

## User Stories

Accounts and sharing

1. As a new user, I want to create an account, so that my lists belong to me.
2. As a returning user, I want to sign in on my phone and see my lists immediately, so that I can use it in the moment.
3. As a user, I want to create a list for a companion (for example "with Sara", "with Ali", "with Family"), so that places I want to go with different people stay separate.
4. As a list creator, I want to invite my companion with a link, so that they can join without friction.
5. As an invited person, I want to sign up or sign in through the invite link and land on the shared list, so that joining takes one step.
6. As a user, I want to belong to many lists at once, so that I can use one account for my girlfriend, my friends, and my parents.
7. As a list member, I want to see everything my companion has added, so that we share one source of truth.
8. As a list member, I want my companion's edits to show up for me, so that we are not looking at stale information.
9. As a list creator, I want to remove a member or delete the list, so that I can clean up when it no longer applies.
10. As a list member, I want to leave a list, so that I can stop seeing it.

Adding places (version 1, no LLM)

11. As a user, I want to search for a place by name and pick a result, so that its location is filled in for me.
12. As a user, I want to paste a map link and have the place filled in, so that I can add a place I already found on a map.
13. As a user, I want a fallback when a link can't be understood (search or a manual pin), so that I'm never stuck.
14. As a user, I want to drop a pin on the map or enter a location myself, so that I can add places that search doesn't know.
15. As a user, I want to give a place a name, a type, and a priority, so that I can find it later.
16. As a user, I want to attach a free-text note, so that I remember why we wanted to go (for example "the pasta looked great in the reel").
17. As a user, I want to attach the original link (for example the Instagram reel), so that I can open it later and so a future LLM step can use it.
18. As a user, I want to choose which list a place goes into when I add it, so that it lands with the right person.
19. As a user, I want to add a place in as few taps as possible, so that I actually do it.

Deciding where to go

20. As a user, I want to open a list and see all places we have not visited yet, so that I see our options.
21. As a user, I want to filter the list by type, so that I can narrow down to "a cafe tonight".
22. As a user, I want higher-priority places shown first, so that the ones we care about most come up first.
23. As a user, I want to see the places on a map, so that I can pick something near where we are.
24. As a user, I want to switch between list and map views, so that I can use whichever helps.
25. As a user, I want to see how far each place is from me, so that I can choose by distance.
26. As a user, I want a "pick one for us" button that chooses a random place from what is currently filtered, so that we can stop debating.
27. As a user, I want to open a place and see its details, notes, and original link, so that I remember what it is.

Managing places

28. As a list member, I want to edit a place's name, type, priority, note, and location, so that I can correct or update it.
29. As a list member, I want to change a place's priority, so that our preferences can change over time.
30. As a list member, I want to mark a place as visited, so that we know we have done it.
31. As a list member, I want visited places to stay in the list, separate from the ones we have not visited, so that they remain a memory.
32. As a list member, I want to view visited places, so that I can look back.
33. As a list member, I want to mark a visited place as not visited again, so that I can fix a mistake or return to it.
34. As a list member, I want to delete a place, and to undo that, so that an accident doesn't lose data.
35. As a user, I want to add my own place types per list beyond the defaults, so that the list fits how we use it.

Platform

36. As a phone user, I want the app to be comfortable to use on a small screen, so that I can use it anywhere.
37. As a phone user, I want to install it to my home screen, so that opening it is quick.

42. As a list creator, I want to set in the list's settings who can add, edit, delete, and invite, so that the list follows the rules my companion and I agree on.

Later (not version 1, shaped in the design so it can be added)

38. As a user, I want to send a reel, link, or text to the app and have an LLM extract the place, so that I don't type details.
39. As a user, I want to send a place to a Telegram bot and have it land on the right list, so that I can save a place without opening the app.
40. As a user, I want to send a place through an Instagram bot, so that I can save it right where my friend sent it.
41. As a user, I want to add a rating and a longer note to a visited place, so that we remember how it was.

## Implementation Decisions

Decisions below are marked **Owner** when the owner stated them, and **Mine** when they are my calls and open to challenge.

Shape of the product

- **Owner:** A mobile-friendly web app first. No native apps.
- **Owner:** Real accounts per person, with lists shared between members. A person can be in many lists.
- **Owner:** A place has a type (restaurant, cafe, place to visit) and a priority, supports filtering and sorting, and is shown on a map and in a list.
- **Owner:** Visited places are kept, not deleted. Notes or ratings can come later.
- **Owner:** Version 1 works completely without an LLM and has no Telegram or Instagram bot. Manual adding is acceptable for version 1.
- **Owner:** The preferred long-term way to add a place is sending it to an LLM-backed tool (reel, link, text); search and map-link/manual entry are the fallbacks.

Modules and interfaces

- **Mine:** Separate the product into these parts: accounts and invites; lists and membership; places (the record and its lifecycle); place lookup (search, map-link parsing, manual pin); and the views (list, map, filter, pick-one).
- **Mine:** Creating a place goes through a single "add place to list" operation with a structured input (list, name, type, priority, location, note, source link). The screens call it now; an LLM step and the bots call the same operation later. This is the main seam for future growth.
- **Mine:** Place lookup sits behind one interface (query or link in, candidate places out), so the map and search provider can be swapped without touching the rest.

Data and behavior

- **Mine:** A place has: name, type, priority, location (coordinates and optional address), note, source link, visited flag with a visited date, who added it, and created/updated times.
- **Mine:** Priority has three levels: low, normal, high.
- **Mine:** Types are defined per list, seeded with restaurant, cafe, and place to visit; members can add more.
- **Owner:** Who is allowed to do what in a list must be configurable in the app's settings, not hard-coded.
- **Mine:** Default permissions for a new list: any member can add, edit, and mark places visited; places are soft-deleted (recoverable); only the list creator can delete the list or remove members. The list creator can change these per list in the list's settings (for example restrict editing or deleting to the creator, or let any member delete).
- **Mine:** Invites use a share link with an expiring token. A new person can sign up through the link. No member cap.
- **Mine:** Map-link parsing is best-effort: read coordinates or a place name from the link; short links are resolved on the server; if that fails, fall back to search or a manual pin.
- **Mine:** "Pick one for us" chooses randomly from the currently filtered, unvisited places.
- **Mine:** Home screen defaults to the list of the most recent list with a map toggle. The owner has seen three wireframes (list first, map first, people first) and has not chosen.

Technology (the owner delegated these choices)

- **Owner:** The target audience is Iranian users, and the owner will host it on a server of their own (provider not chosen yet).
- **Mine:** A TypeScript web app (for example Next.js) with a Postgres database that runs on an ordinary server, so it can be hosted inside Iran or abroad. A foreign hosted backend such as Supabase is avoided because it may be slow or filtered for Iranian users.
- **Mine:** Neshan (platform.neshan.org) for the map, place search, and geocoding, because Google Maps services are not usable for Iranian users and billing. Neshan offers a web map SDK (MapLibre, Leaflet, OpenLayers), place search, geocoding, reverse geocoding, nearby search, and POI details. Whether it returns photos, ratings, or opening hours, its per-request prices, and its rules on storing results are unverified (see Further Notes). Google Maps and Neshan short links are still accepted as input where possible. Neshan's own data is OpenStreetMap-based.
- **Mine (interim, replaceable):** Until Neshan answers, place search and storage use OpenStreetMap data from the Iran extract (about 220 MB), served by our own search service (Photon or Nominatim) and our own map tiles, so no third-party terms forbid storing places. The map is drawn with MapLibre. OSM's license allows storing the data if the OpenStreetMap credit is shown. If Neshan allows storage in writing, the lookup interface is swapped to Neshan. Coverage test (owner's 5 real places, public OSM search): 3 found with Persian-name queries, 2 not found; the owner confirmed one of the misses also does not exist in Neshan, and judged the coverage good enough for version 1. Because some places will be missing, adding by pasted map link or manual pin is a required path, not an extra.
- **Owner request, my design:** Version 1 signs in by email: the user enters an email, receives a 6-digit code, and types it in (no password). Phone number with an SMS code is added after an SMS provider (the owner is considering Kavenegar) is set up; its screens (1 and 7) are already drawn and kept. An account is identified by its email in v1, so adding phone sign-in later needs a way to link a phone number to an existing account. Email delivery to Iranian email providers is unverified and should be tested early.
- **Mine:** Installable web app (PWA) behaviour is wanted but not required for version 1.

## Testing Decisions

All of these are **Mine** and proposed for the owner to confirm.

- A good test checks external behavior only: what a member sees and can do through the "add place to list" operation, the list queries, and the screens. It should not depend on internal structure, so the internals can change freely.
- Highest seam: the "add place to list" operation together with the list queries (filter by type, priority order, visited versus not visited, pick-one). Most tests go here.
- Permissions and sharing are tested at the same level: two users, one shared list, one outsider. A member can add, edit, and mark visited; an outsider sees nothing; only the creator can delete the list or remove members.
- Place lookup is tested against its interface with fixed sample inputs: names, full map links, short links, links with no coordinates (fall back), and nonsense (clean failure). Network calls are replaced by recorded responses.
- A small number of end-to-end checks on a phone-sized screen cover the main flow: sign up, create a list, invite, add a place, filter, mark visited.
- Prior art: none. The project has no existing code yet.

## Out of Scope

- Telegram bot and Instagram bot.
- LLM extraction of places from reels, links, or text.
- Native mobile apps.
- Ratings and rich notes on visited places (planned for later).
- Reminders, scheduling a visit, or trip planning.
- Anything involving payments, bookings, or ordering food.

## Further Notes

- Anti-goals to protect: adding a place must not feel like work (an empty list means failure even if every feature exists), and the list must not become a graveyard that is never checked at decision time.
- Answered: the audience is Iranian users, so Neshan replaces Google/OSM for map and place data. Still to verify before building: Neshan's per-request prices, whether place search results include photos, ratings, and hours, and whether its terms allow saving place data in our own database (the owner's lists depend on this).
- Neshan's technical appendix (read by the owner and me) says users may not store any part of the platform's data (clause 2), may not bulk-collect or store "nearby places" data (clause 10), may not cache raster tiles (clause 8), may not use it for navigation (clause 1), and must show visible attributions to OpenStreetMap and neshan.org (clause 11). Violations carry personal legal and financial liability (clause 12). Saving a chosen place's name and coordinates in our database is the core of this product, so the map and place-data provider is **unresolved** until Neshan confirms in writing that this is allowed, or another source is chosen. Place lookup stays behind one swappable interface so the provider can change.
- Visual direction chosen by the owner: "A · Warm & social" (cream background, coral accent, soft rounded cards with gentle shadows, Vazirmatn font), designed right-to-left in Persian. The Figma file "BahamBerim" (https://www.figma.com/design/pGqwXTsLhaGIUNlkD9zw9l, copied to the owner's second Figma account) holds the home screen for directions A, B, and C; only A is kept. Home screen layout is list first with a list/map toggle, a type filter, priority tags, and a "pick one for us" button. Card thumbnails are placeholders because OSM has no photos; what goes there is undecided.
- Screens designed so far in direction A (Figma file above, bottom row): sign-in with phone number and SMS code, my lists, map view, add place (search, paste a map link, or drop a pin). Place thumbnails use a small icon per type (cup for cafe, fork and knife for restaurant) until photos exist. The map shows the required "© OpenStreetMap" credit, and the place sheet opens a separate navigation app instead of giving directions itself. Since then all of these were drawn and visually checked (numbering follows the file): 5 place form, 6 place details, 7 SMS code (digits entered left to right), 8 list settings and permissions, 9 invite, 10 visited history, 11 welcome, 12 no lists yet, 13 create list, 14 join through an invite link, 15 "pick one for us", 16 "we went" sheet (date, stars, note, go again), 17 details of a visited place with past visits, 18 filters sheet, 19 permission picker, 20 delete confirmation (soft delete, restorable for 30 days), 21 add place with no search results, 22 profile and notification settings, 23 manage place types, 24 paste a map link, 25 drop a pin on the map, 26 list with no places yet, 27 server error, 28 sign in with email, 29 email code entry (6 digits, entered left to right). Screens 1 and 7 (phone and SMS) are for later; the join screen and profile now show email. Placeholders and my calls, all unconfirmed by the owner: the invite domain (now decided: `baham-berim.ir`, set through `APP_URL`; Figma still shows `bahamberim.app`), the 30-day restore window, a weekly reminder toggle and a "partner added a place" notification toggle in the profile, the "who is this list for" choice when creating a list (partner, friend, family, alone), and sample places and dates. Not yet designed: the home screen's map tab with filters applied, edit place (reuses the place form), a permission menu for each of the five rules beyond the delete rule, tablet or desktop layouts, dark mode.
- Font: Vazirmatn stays. The owner found it generic and compared Baloo Bhaijaan 2, Alexandria, Almarai and others on the real home screen, then judged Vazirmatn better than all of them. It can be changed later if a better font is found; Estedad, Shabnam and Sahel were not available in Figma and were not tried. Keep the font behind one setting in the code so a change is cheap.
- Build status (27 Oct 2026): tickets 1 to 16 are built (Next.js 16, TypeScript, Postgres via Drizzle; an embedded Postgres is used in development). Sign-in email is **mocked**: nothing is sent and every code is `12345` (5 digits, not the 6 in Figma). Place search and map tiles use the public OpenStreetMap-based demo servers until the owner's own are set up. Deployment files exist but were **not run**; there is no hosting decision yet. See `README.md`, `docs/self-hosting.md` and the "Outcome" section of each file in `.scratch/bahamberim/issues/`.
- UI and UX quality is a top priority because the owner wants to position this later as a paid product. A design pass (Figma and/or an installed design skill) comes before building screens.
- Open question for the owner: which home screen (list first, map first, or people first)? The default above can change without touching the data layer.
- The Instagram reel is kept as a link on the place because it is the future input for LLM extraction.
- Name: "BahamBerim" is the working name taken from the project folder.
- Issue tracker: the project has no issue tracker or git repository yet, so this spec is saved as a file and was not published anywhere.
