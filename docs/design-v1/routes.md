# Baseline routes and handoff

The Current baseline is deploy-v46 at `33d35522ff126e8f73f4757f1ee9d5c62a556569`. The design references below are decision names, including future milestones. See the [trial scope](../adr/0013-design-trial.md) before assuming a screen has migrated.

| Route | Design reference | Keep or verify at the handoff |
| --- | --- | --- |
| `/` | Welcome A | Use the actual existing welcome artwork, headline, scroll content and footer. Preserve signed-in redirects. |
| `/signin` | Email A | Direct wordmark, linked destination, correct password flag, support and legal links. |
| `/signin/code` | Code A | Paste and normalize five digits, auto-verify once, correct the address, distinguish resend from expiry and handle interrupted verification. |
| `/onboarding/name` | Name B | Keep the one question, preserve the intended destination and retain typed name on refusal. |
| `/signin/password` | Login A · Signup B | Password visibility, recovery by label, two signup forms, email verification and explicit confirmation. Respect disabled password access throughout. |
| `/signin/password/reset` | Recovery | Email correction, code, new password and the session consequence before explicit submission. |
| `/privacy` | Legal B | Visibility first. Retain all copy, independent expansion and configured durations. |
| `/terms` | Legal B | Keep full sections and cross-links. Return to reading position. |
| `/lists` | Quiet Home | Center Lists. Preserve create, join, counts, personal names and conditional install prompt. Check similar names, no lists and many lists. |
| `/lists/new` | Name only | Same creation form from Home, Inbox and direct entry. Name limit 60, defaults retained. From Inbox return to the pending selection without filing automatically. |
| `/join` | Invitation entry | Accept link or token, correct invalid input, preview before joining. |
| `/join/[token]` | Preview | Shared name, inviter, available samples, counts and permissions. Cover existing membership, sign-in handoff, expiry and replacement. |
| `/l/[listId]` | Large group · Share B · Map | Keep share when authorized, history, roster and settings. Guard filter access with zero or many categories. Distinguish empty, fully visited and filtered-out. Check crowded pins, denied location and return. |
| `/l/[listId]/add` | Capture | Search, branch selection, manual name, map link and pin. Keep conditional Instagram import when imports are enabled and the pilot is not configured. Its code, expiry, check, review and fallback flow still needs a connected design. |
| `/l/[listId]/add/link` | Add alternatives | Resolve supported map links, handle malformed and unreadable URLs. A generic social link is an attachment and does not establish a location. |
| `/l/[listId]/add/pin` | Pin | Position, adjust, reverse lookup, confirm or cancel. Verify actual map and keyboard access. |
| `/l/[listId]/add/form` | Optional categories | Name alone saves. Location, city or neighborhood, categories, note and link remain optional. Keep an entered draft while changing a pin or category. |
| `/l/[listId]/pick` | Browse suggestions | Weighted unseen candidates, previous and forward, explicit next round. No vote on browsing. No eligible places disables Pick. One gives details access. |
| `/p/[placeId]` | Interest · Visits | Preserve both vote strengths, inspection, clear and downgrade, solo behavior, navigation apps, source, author, time, transfers, visit history and management. Recheck menu eligibility independently. |
| `/p/[placeId]/edit` | Management | Prefill all fields, update categories together, preserve changes on conflict, explicit Save. A separately created category survives cancellation. |
| `/p/[placeId]/location` | Location | Confirmation from Details saves the point. From Edit it updates the draft. Cancel preserves the original. |
| `/l/[listId]/visited` | History A | Newest first by Jalali month. Distinguish separate outings and distinct places. Edit or delete one visit with permission. Keep reopening separate from recording. |
| `/l/[listId]/invite` | Invitation management | Share, manual copy fallback, QR, validity, explicit creation, renewal and revocation. Verify real device handoffs. |
| `/l/[listId]/settings` | Settings · Members B · Permissions A · Restore A2 | Personal override, reset and shared name. Separate roster and permissions. Creator removal, member leave and creator deletion. Restore needs Delete. Current page supplies only ID and name, so branch identification, preview and countdown need more data. |
| `/l/[listId]/types` | Categories A | View-only access, Edit for changes. Stable tag by ID, create, rename, artwork, reorder by drag, tap or keyboard, delete only associations. |
| `/inbox` | Multi-list filing | Preserve linkage, private unmatched items, correction by name or search, original post, selection up to 50, eligible destinations, explicit confirmation, discard and conditional Undo. |
| `/profile` | Account D | No illustration. Edit name, show full identifiers, verify added email, retain appearance, Instagram pairing and disconnect, support, channel, legal links and sign-out cleanup. |
| `/profile/types` | List selector | Zero lists hides entry, one goes directly, many use a selector. Preserve identity and return path. |
| `/profile/notifications` | Notifications B | Channel labels once. Three activities per channel, separate email weekend reminder. Distinguish setting up this phone from account preferences. Handle missing email, denied permission, iOS installation, unavailable service and failed saves. |
| `/unsubscribe` | Email outcomes | Preserve no-login unsubscribe for each type, unrelated choices, invalid-link handling and a working path back to Account. |

**System states** — States and Notices B cover loading, recoverable page failure, missing page and global fallback in addition to local states. Keep a minimal fallback if the shell fails. Never claim that content is cached, a draft is durable, a save failed or a device is offline without the corresponding evidence. A refused save may retry. An unknown result requires reconciliation, with no automatic resubmission.


## Sequence

Each current non-developer page has one completion stage. A shared shell or an earlier owner preview may touch it sooner. Keep URLs and existing deep links. Names below omit the `src/app` prefix and `page.tsx` suffix.

| Stage | Routes | Completion criteria |
| --- | --- | --- |
| 2 · Entry | `/lists`, `/lists/new` | Ribbons, personal names, counts, create, join, empty states and conditional install. Creation from Inbox returns without filing. |
| 2 · Browse | `/l/[listId]`, `/p/[placeId]` | Complete the list and Details handoff. Keep permission-specific controls, unlocated places, empty and all-visited states. Map and History connections finish in stage 3. |
| 2 · Capture | `/l/[listId]/add`, `/l/[listId]/add/form` | Keyboard-closed shortcuts, branch search, editable suggestions and name-only save. Preserve input across cancellation, refusal and category changes. |
| 3 · Location and edits | `/l/[listId]/add/link`, `/l/[listId]/add/pin`, `/p/[placeId]/edit`, `/p/[placeId]/location` | Confirm from Edit changes the draft. Confirm from Details saves the point. Test unavailable maps, denied location, pin overlap, stale edits and invalid links. |
| 3 · Choose | `/l/[listId]/pick` | Map remains a state of the list. List uses explicit filters, Map uses eligible visible pins. Preserve bounds, filters and the round through Details. Handle zero, one, many and newly ineligible candidates. |
| 3 · Remember | `/l/[listId]/visited` | Visit sheet in Details, exact outing return, newest first, edit, delete, reopen and repeat without duplicate records. Test the short screen in landscape. |
| 4A · Invitations | `/join`, `/join/[token]`, `/l/[listId]/invite` | Public preview uses the shared name. Preserve signed-out handoff, member status, expiry, replacement, sharing and QR fallback. |
| 4A · Management | `/l/[listId]/settings`, `/l/[listId]/types`, `/profile/types` | Separate roster and permissions, personal versus shared name, categories, read-only roles, leave, removal, list deletion and place recovery. Return to the correct origin. |
| 4B · Inbox | `/inbox` | Preserve pairing, private corrections, explicit recipients, restricted previews, discard and eligible Undo. Test transfers from Details as well. |
| 4B · Account | `/profile`, `/profile/notifications` | Name editing, identifiers, appearance, notification channels, support, Instagram access and sign-out cleanup. Test device support and denied permissions. |
| 4C · Entry and sign-in | `/`, `/signin`, `/signin/code`, `/onboarding/name` | Keep the welcome design and signed-in redirect. Preserve safe destinations, email correction, code expiry, resend and name handoff. |
| 4C · Password | `/signin/password`, `/signin/password/reset` | Retain existing availability rules, password sign-in, signup, recovery and explicit confirmation. Preserve verification state without copying secrets. |
| 4C · Public documents | `/privacy`, `/terms`, `/unsubscribe` | Full documents, expandable sections and return position. Keep unsubscribe scope and unauthenticated access. Separate behavior changes from visual changes. |

**Across stages.** Include `loading.tsx`, `error.tsx`, `not-found.tsx` and `global-error.tsx` in the shell work, then exercise them with each new journey. Keep a minimal fallback independent of the selector. Check the known-offline notice, time-limited Undo priority and the install prompt together. Dev email and modal fixtures are test support.
