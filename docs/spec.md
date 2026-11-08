# BahamBerim: shared "places we want to go" list

Status (8 November 2026): version 1 is built and live at https://baham-berim.ir, release [deploy-v36](https://github.com/AMohammadzadeh/bahamberim/releases/tag/deploy-v36) (7 November 2026). This file keeps the product intent and the decisions behind it. What is live today: "State of the app" in `README.md`. UI rules: `DESIGN.md`. Persian copy: `docs/ux-writing.md`. Open work: the [GitHub issues](https://github.com/AMohammadzadeh/bahamberim/issues).

## Problem Statement

My friends and I often say "let's go there sometime": a friend sends me an Instagram reel of a cafe, or I mention a restaurant we should try. Then we forget. The real pain shows up later, when we finally ask "where should we go?": the places we once wanted to try don't come back to mind, so we pick from scratch and never visit the ones we had already flagged.

I also want different lists for different people: places I want to go with my girlfriend, with a friend, with my parents. And my companion has to be able to see and use the list too, otherwise it is just my private memory again.

## Solution

A mobile-friendly web app that holds a shared wishlist of places per person or group. When we are deciding where to go, I open the list for that person, filter by type (restaurant, cafe, place to visit), see the higher-priority places first, and browse them as a list or on a map. When we go, the place is marked as visited and stays in the list as a memory instead of disappearing.

Adding a place must be easy. In version 1 that means searching for a place by name, or pasting a map link (such as a Google Maps link), or placing a pin manually, with optional notes and the original link (such as the reel). Version 1 has no LLM. Later versions add an LLM that extracts the place from a reel, link, or text, and Telegram and Instagram bots that let us send a place to the app without opening it. Version 1 is built so those can be added without rewrites.

Version 1 was built for me and one friend. Since the public welcome page (#29) anyone can sign up from it.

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
41. As a user, I want to add a rating and a longer note to a visited place, so that we remember how it was. (Built in version 1: the "we went" sheet has date, stars, note and "go again".)

## Implementation Decisions

Decisions below are marked **Owner** when the owner stated them, and **Mine** when they are my calls and open to challenge.

Shape of the product

- **Owner:** A mobile-friendly web app first. No native apps.
- **Owner:** Real accounts per person, with lists shared between members. A person can be in many lists.
- **Owner:** A place has a type (restaurant, cafe, place to visit) and a priority, supports filtering and sorting, and is shown on a map and in a list.
- **Owner:** Visited places are kept, not deleted, with the date, stars and a note of each visit.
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
- **Mine:** Default permissions for a new list (`DEFAULT_PERMISSIONS` in `src/lib/core/lists.ts`): any member can add, edit (including the list's categories), and mark places visited; only the list creator can delete places and invite; places are soft-deleted (recoverable); only the list creator can delete the list or remove members, and any member can leave. The list creator can change the add, edit, visit, delete and invite rules per list in the list's settings (for example restrict editing to the creator, let any member delete or invite, or let no one delete).
- **Mine:** Invites use a share link with an expiring token. A new person can sign up through the link. No member cap.
- **Mine:** Map-link parsing is best-effort: read coordinates or a place name from the link; short links are resolved on the server; if that fails, fall back to search or a manual pin.
- **Mine:** "Pick one for us" chooses randomly from the currently filtered, unvisited places, weighted by priority (high 3, normal 2, low 1; `src/lib/core/pick.ts`), and "another one" never repeats the place just shown unless it is the only one.
- **Owner (2026-10-29):** The list screen is the key screen: rows like Telegram's chat list, a map strip above them that enlarges when tapped, type chips, and a fixed "pick one for us" button (`DESIGN.md`).

Technology (the owner delegated these choices)

- **Owner:** The target audience is Iranian users; the app is hosted inside Iran.
- **Mine:** A TypeScript web app (for example Next.js) with a Postgres database that runs on an ordinary server, so it can be hosted inside Iran or abroad. A foreign hosted backend such as Supabase is avoided because it may be slow or filtered for Iranian users.
- **Mine:** Map and place lookup behind one swappable interface. Production: Neshan's map (MapLibre SDK), reverse geocoding and, since deploy-v22 (1 November 2026), Neshan Search. Own Photon and tile servers are described in `docs/self-hosting.md` but have not been run. Coverage test (owner's 5 real places, public OSM search): 3 found with Persian-name queries, 2 not found, judged good enough for version 1. Because some places will be missing, adding by pasted map link or dropped pin is a required path, not an extra.
- **Owner:** Hosting on Liara (Iran) with its Postgres database; see `docs/liara-deployment.md`.
- **Owner request, my design:** Version 1 signs in by email: the user enters an email, receives a 5-digit code valid for 10 minutes, and types it in. Username and password sign-in also exists (`docs/password-login.md`); a password account can add an email later. Phone number with an SMS code is added after an SMS provider (the owner is considering Kavenegar) is set up; its screens are drawn in Figma and kept. Adding phone sign-in later needs a way to link a phone number to an existing account.
- **Mine:** Installable web app (PWA) behaviour is wanted but not required for version 1. (Built: the app has a manifest and suggests installing it on the phone, #136; real-device acceptance is #143.)

Decisions since 30 October 2026 that changed product behaviour

- **Owner (2026-11-03):** Phone notifications ship before delivery in Iran is proven; they go to other members on the same list events as the emails ([#139](https://github.com/AMohammadzadeh/bahamberim/issues/139), PR #141). Android Chrome delivery in Iran confirmed by the owner on 2026-11-05 (#21); see `docs/phone-notifications.md`.
- **Owner (2026-11-05):** One notifications screen with phone and email switches per kind, per account (#150, PR #152).
- **Owner (2026-11-06):** The invite screen shows the link and its QR code instead of Telegram, Eitaa and SMS buttons (#151, PR #155).
- **Owner (2026-11-06):** Persian privacy and terms pages, linked from welcome, sign-in and the account screen (#18, PR #156).
- **Owner (2026-11-06):** A public welcome page with three how-it-works steps for visitors (#29, PR #181).
- **Owner (2026-11-06):** Analytics is our own server-side event table, on in production; no third-party analytics tool unless the data shows a need ([ADR 0005](adr/0005-first-party-product-events.md), PR #176, activated in #174).
- **Owner (2026-11-07):** Places' types are called «دسته‌بندی» in the product; code, schema and the glossary keep "type" (#206, PR #207). Categories stay per list, managed by members allowed to edit; PR #205 added drag and keyboard reordering.
- **Owner (2026-11-07):** Telegram support bot and channel are linked from the account screen, and support from welcome and sign-in (#193, PR #194).
- **Fix (merged 2026-11-07, not yet deployed):** Saving a place whose form is older than another member's saved edit is refused with a "refresh and review" message instead of overwriting it (#195, PR #202).
- **Working method, not product (2026-11-07):** Agent work is dispatched through role threads during a control-plane trial ([ADR 0006](adr/0006-control-plane-experiment.md)).

## Testing Decisions

All of these are **Mine** and proposed for the owner to confirm.

- A good test checks external behavior only: what a member sees and can do through the "add place to list" operation, the list queries, and the screens. It should not depend on internal structure, so the internals can change freely.
- Highest seam: the "add place to list" operation together with the list queries (filter by type, priority order, visited versus not visited, pick-one). Most tests go here.
- Permissions and sharing are tested at the same level: two users, one shared list, one outsider. A member can add, edit, and mark visited; an outsider sees nothing; only the creator can delete the list or remove members.
- Place lookup is tested against its interface with fixed sample inputs: names, full map links, short links, links with no coordinates (fall back), and nonsense (clean failure). Network calls are replaced by recorded responses.
- A small number of end-to-end checks on a phone-sized screen cover the main flow: sign up, create a list, invite, add a place, filter, mark visited.

## Out of Scope

- Telegram bot and Instagram bot.
- LLM extraction of places from reels, links, or text.
- Native mobile apps.
- Scheduling a visit or trip planning. (Members can get emails and phone notifications when others add, remove or visit places. A weekly reminder email of places still to visit exists in code, but its production scheduler is not set up, #3.)
- Anything involving payments, bookings, or ordering food.

## Further Notes

- Anti-goals to protect: adding a place must not feel like work (an empty list means failure even if every feature exists), and the list must not become a graveyard that is never checked at decision time.
- Map and place data: production draws Neshan's map and uses Neshan reverse geocoding and Neshan Search (since deploy-v22). Neshan replied on 2026-10-27 that coordinates, addresses and places chosen by users may be stored, but their responses must not be stored as received and their service must not be used to extract data. The app stores only the place a person picks. Neshan's terms also forbid automatic access to their site, which covers reading coordinates from pasted Neshan and Balad share links; the owner closed #17 on 2026-11-05 stating that permission exists, so the app keeps reading those links. The map shows the required Neshan and OpenStreetMap credits.
- Look and feel: superseded by `DESIGN.md` (Telegram as north star, Radix Colors, Vazirmatn). The first "warm & social" direction remains only on Page 1 of the Figma file.
- Font: Vazirmatn, behind one setting in the code (`src/app/fonts.ts`) so a change is cheap. Fontiran fonts (Ravi, Lahzeh, Yekan Bakh, Dana) are untested candidates.
- The Instagram reel is kept as a link on the place because it is the future input for LLM extraction.
- UI and UX quality is a top priority because the owner wants to position this later as a paid product.
- Name: "BahamBerim" (با هم بریم). Domain: baham-berim.ir. Source: the private GitHub repository `AMohammadzadeh/bahamberim`; open work is tracked as GitHub issues.
