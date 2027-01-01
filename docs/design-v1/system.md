# BahamBerim design system v1

[Current edition](../../DESIGN.md) · [Review checklist](guardrails.md) · [Route inventory](routes.md) · [Rollout](../adr/0013-design-trial.md)

Approved direction, 2 January 2027. The route inventory and the rollout record distinguish proposed behavior from implemented behavior. Preserve existing permissions and shared data contracts.

## 1 · Start with the user

Someone hears about a café, saves it before forgetting the name, later chooses with friends and remembers the outing. Let the same place be recognizable at all four moments.

1. **Give each surface one first task.** Name the action and the friction. Comparing several options or reading a policy can be the task. Give a screen a dominant button only when a single action deserves it.
2. **Use the smallest cue that helps someone decide.** On a list, show how many. On a place, show who. On inspection, show names and strength. Put artwork where it aids recognition or gives one subject character.
3. **Preserve trust.** State who sees a change, when it takes effect and how to recover when those facts matter. Keep the way back. Treat every missing capability as an open issue until explicitly retired.

**Placement test.** If a new element has no natural home, write down what someone would be unable to do without it. Try extending the nearest existing control. If the answer is “nothing”, remove it. Never add a chip, card or paragraph just to balance a composition.

## 2 · Visual foundations

Persian first, RTL, neutral paper, clear type and a softer second line. Warmth comes from hand-drawn places. Keep the page free of a warm wash, gradients and decorative panels. Preserve Light, Dark and System with the existing per-device preference. Light is the default.

### Color by purpose

Use the role for the job, including when two roles share a value. In dark mode a filled button stays tomato with white content. Text links use coral. A tomato label on charcoal would have only 3.15∶1 contrast.

| Role | Light | Dark | Use |
| --- | --- | --- | --- |
| Paper | `#FDFCFD` | `#201E21` | Page, sheet, bar and row |
| Fill / pressed | `#F2EFF3` / `#EAE7EC` | `#302E33` / `#3C393F` | Field or quiet action / pressed neutral surface |
| Divider | `#DBD8E0` | `#423F45` | Structural hairline only |
| Ink | `#211F26` | `#EEEEF0` | Names, headings, ordinary controls |
| Secondary | `#65636D` | `#B5B2BC` | Useful context, secondary icons, field labels |
| Primary fill / content | `#C7371D` / `#FFFFFF` | `#C7371D` / `#FFFFFF` | Main commitment and central Add |
| Action text | `#C7371D` | `#FF8568` | Link, active navigation, focus on paper |
| Agreement / tint | `#226859` / `#E6F6EB` | `#86D6B3` / `#132D21` | «همه», active interest and selected vote surface |
| Danger / tint | `#CB1D63` / `#FFE9F0` | `#FF92AD` / `#381525` | Removal icon and named action. Cancel stays neutral. |
| Connection surface / ink / signal | `#2D2932` / `#FFFFFF` / `#FFDA89` | Same, with a secondary edge | Persistent notice, message and disconnected icon / retry |

Keep welcome's white action over its existing scene and invitation QR codes on light paper in both themes. Use the existing identity palette for decorative ribbons, tags and people. Repeats are allowed. Always pair color with a name, shape or symbol.

**Contrast.** Minimum targets are 4.5∶1 for normal text and 3∶1 for essential symbols, boundaries and focus against adjacent colors. Solid-pair calculations for light / dark give 15.92 / 14.28 for ink on paper, 5.77 / 7.93 for secondary on paper, 5.14 / 6.94 for text actions on paper, 5.26 in both themes for primary content, and 5.87 / 8.62 for agreement on its tint. Check actual artwork, maps and compound states separately.

### Type, spacing and shape

Use the bundled Vazirmatn variable face. All dimensions are CSS px at default text size. Scale type and line boxes with user settings. Preserve Persian dots, ascenders and diacritics. Use a larger title for a single subject. In a list, the area beneath a name can be the only way to distinguish branches.

| Role | Size / line / weight | Use |
| --- | --- | --- |
| Page | 28 / 40 / 750 | Root title, main subject in Pick or Details, single onboarding question. One per screen at most. |
| Title | 17 / 28 / 600 | Compact header, row name, sheet heading, form action |
| Body | 17 / 30 / 400 | Inputs, notes, explanations, readable document text |
| Support | 15 / 24 / 400 | Area, secondary description, form label, category filter. Use 600 for an active filter or inline action. |
| Meta | 13 / 20 / 400 | Date, count, bar label. Use 600 for selected emphasis. |

- **Spacing.** Use 4 between title and context, 8 within a group, 12 between adjacent controls, 16 at content edges and 24 between sections. Align by the reading edge. Start dividers at the text, leaving the art column clear.
- **Rows.** Illustrated rows start at 76 high. Fit the drawing in a 44 square followed by an 8 gap. Text starts 68 from the right edge including the inset. Simple settings rows start at 52. Let both grow. Keep independent actions outside the main tap target.
- **Surfaces.** Fields start at 48 high and form actions at 50. Use 15 corners for both and for notices, 22 for the top of sheets, fully round for avatars and Add, square edges for rows. Central Add is 48 × 48. Separate flat surfaces with a 1 px divider. Reserve shadows for legibility over map tiles.
- **Icons.** Use a single outline family on a 24 grid with roughly 2 stroke, rounded caps and joins. Use 18–20 for compact inline marks. Mirror directional navigation in RTL. Preserve familiar map, clock, check and brand symbols. Name each interactive icon. Give controls at least 44 × 44 and a non-gesture alternative.
- **Fit.** Shrink decorative art first. Wrap identifying names and control labels, then allow the surface to scroll. Keep controls reachable. Do not shrink essential type or hide an action on a small screen.

## 3 · Component decisions

### Recognition and hierarchy

| Surface | What earns attention | What stays quiet |
| --- | --- | --- |
| Lists | One shared scene, names and stable ribbons | No notebook per row. Keep ribbon inside the row target. Repeat it in the destination picker and open list. Rename and reorder preserve identity. |
| Inside a list | Name, compact member total, small place illustrations | No skyline, member strip, dashed seats or row vote buttons. Long lists remain flat. |
| Place | One image, name, category names and area, interest | Keep individual choices here. Reveal full names and strength on inspection. |
| Pick | One larger illustration, name and useful area | Omit the pool count, redundant status, vote narration and ornamental map. |
| Account, Settings, forms | Identity or the field currently being edited | No generic hero, decorative avatar, repeated heading or instructions for obvious controls. |
| Blocked page | One relevant illustration and a way forward | A field error, empty filter result or temporary outage needs local recovery. |

**Art rules.** Use the reviewed ink outline, warm flat fills and occasional cool greens for objects. Keep consistent silhouettes at row scale. Use known artwork when available. On charcoal, lighten thin details such as steam, stems and handles without tinting the whole scene. For a manually created place with just one category, use its illustration. Otherwise use the general pin when art is unknown. Keep the artwork stable across category edits and filters. For a custom category use a luggage tag with its first letter or digit, or a mark if neither exists. Vary silhouette and fill for collisions, preserve the assigned variant by category ID and always show the name.

### Choose a control by its effect

| What the user wants | Use | When it takes effect |
| --- | --- | --- |
| Switch root section | Labeled icon tab with active state | Navigate. Keep tab positions stable. |
| Open an object with a separate group total | Main row plus independently named inspection target | Each opens its own destination. Never nest interactive controls. |
| Change one independent setting | Labeled switch | Immediately, with local pending state and restoration on refusal |
| Compare a few mutually exclusive audiences | Permission segments with all labels visible | Immediately. Keep order stable. Other members see read-only access. |
| Pick several categories or destinations | Checked tiles or rows | Stage changes until the parent Save or transfer confirmation |
| Try several filters | Filter sheet with matching count | Reset changes the draft. Apply commits. Cancel preserves the previous scope. |
| Start one short task while keeping context | Sheet with a clear close control | Focus only when typing is the sole next task. Restore origin on dismissal. |
| Compare many items or manage a section | Full page with Back | Preserve search, selection and position on return |
| Change a shared object irreversibly | Explicit object-specific confirmation | Name audience, effect and actual recovery. Give Cancel a neutral action. |

### Interaction states

| State | What to show | What to preserve |
| --- | --- | --- |
| Default | One dominant action per task. Quiet actions use ink on fill. Text actions sit on paper. | Keep a visible label except for familiar, unambiguous controls with accessible names. |
| Pressed | Neutral rows use the pressed surface and ink. Filled actions retain their colors with an inset ink edge. Text actions underline on paper. Danger uses its own tint. | Keep size and position. Light tomato text on the pressed neutral fill falls to 4.29∶1. |
| Focused | A 2 px action outline separated from the control by 2 px of paper. Use a contrasting backing on maps. | Keep focus visible above the keyboard and bars. Return it to the opener on dismissal. |
| Selected | Pair color with a check, underline, stronger label, switch position or explicit word. | Expose the selected state and label to assistive technology. Keep the control in place. |
| Unavailable | Hide actions outside the person's permissions. Keep temporarily ineligible actions such as an empty Pick recognizable, with muted content and disabled semantics. | If a prerequisite can be fixed, put the remedy beside it. Preserve read-only access where allowed. |
| Pending | Keep the original action width, show progress locally and announce the status once. | Prevent duplicate submissions. Preserve draft values and the user's place. Never depend on a transition or color to confirm success. |
| Failed | Keep the object on screen, label the affected action and offer the safe next step from section 5. | Restore the last confirmed preference on refusal. Check an uncertain write before retrying. |

### Navigation and forms

- **Root.** Ordinary signed-in launch opens Lists. From right to left, «ورودی» · «لیست‌ها» · «حساب». Without Inbox access space the two remaining tabs evenly. Preserve invitations, legal links and protected destinations.
- **List and Map.** Toolbar A places the labeled view switch on the right, a centered plus named «افزودن جا» and «یکی انتخاب کن» on the left. Hide Add when unauthorized. Disable Pick with no eligible candidates. Share B keeps share in the header whenever authorized, plus history and menu. Empty lists keep Add and a labeled Invite if allowed.
- **Details.** Reserve the bottom for «مسیریابی» and «رفتیم» when available. Omit empty bars. Compute each menu action separately. Keep author, time, note, original link, access-controlled post and visit history reachable. Missing location has a local fix for eligible users.
- **Forms.** One named commit, visible labels and field-local correction. Use a format placeholder only when the format is hard to infer. Keep the last field, save, dismiss and errors reachable above the keyboard and device safe areas. Scroll content inside the available space. Avoid a second fixed bar over the first.

## 4 · Keep the journeys connected

These rules supersede earlier examples of the same interaction. Detailed entry points and permissions are indexed in the route inventory. For the first action and the friction on each page, see page intent. Treat those as hypotheses if untested.

| Journey | First action and friction | Rule to carry into the next screen |
| --- | --- | --- |
| Create | Name a list before deciding how to organize it | Name only, 60-character limit, three defaults. Keep creation and joining visible. From Inbox, return to the pending selection without sending. |
| Capture | Save a recommendation before forgetting | Open the illustrated shortcuts with the keyboard closed. Preserve search and branch choice, supported map link, pin and manual name. Name alone saves. Keep city or area, location, categories, note and link optional. A social URL alone cannot prove a location. |
| Organize | Find a book café under either category | Zero to many assignments, one browsing category at once. Start collapsed. Show checked tiles, scroll horizontally in RTL, add the grid shortcut only on overflow. Use an inline grid if it fits, otherwise a searchable page. Reveal previous selections. |
| Find | Compare places in an area without losing saves | Used category shortcuts only. «همه» clears the category only. Filters stay reachable with zero or many categories, including uncategorized on mixed lists. Map has named pins, overlap choice and fit. No persistent totals strip. List retains explicit filters including unlocated matches. Map Pick uses visible eligible pins. |
| Choose | Compare a few options and get a promising one back | Weighted unseen draws. Offer previous and forward, then an explicit next round. Keep available distance and up to two lines of an existing note. Tap illustrated content for details. One candidate gets a details action. Browsing never votes. Changed filters restart the round. |
| Express interest | Show interest without answering a poll | Shared rows omit zero, show a count or green «همه» for unanimity. Both strengths count once. Inspect voters separately. In details tap «بریم» to join, star to switch strength, checked label to withdraw at either level. Solo has one strong toggle. No exclamation mark. |
| Record and revisit | Remember a visit without filling in a review | Today selected, optional rating and note, one save. Keep return preference, edit and removal per visit, and reopening. History shows distinct outings newest first by Jalali month. Restore the exact visit when returning. |
| Edit or locate | Correct one detail without losing other edits | From Edit a pin updates the draft. From Details confirmation saves it. Cancel preserves the prior point. A separately created category persists. Keep unsaved fields on refusal. |
| File Inbox posts | Choose recipients without exposing or losing posts | Start with none selected. Confirm eligible destinations explicitly. Remove only successfully filed originals. Keep skipped originals private. No keep-copy checkbox. Keep correction, discard confirmation, original and restricted preview. |
| Copy or move a saved place | Share the place without sharing group context | Notes stay only with the original list's members. Explain that before confirming if a note exists. Move leaves the original note subject to source recovery. Neither visits nor group votes transfer. Keep ordinary destination auto-interest where enabled. |
| Invite and join | Know which list a link grants access to | One invitation surface for share, copy, QR, validity and revocation. Preview shared identity, available examples and permissions. Handle already joined, expired, replaced and signed-out cases. |
| Manage | Know whether a change affects just me | Distinguish personal name from shared name. Separate permissions, roster and categories. Preserve leave and creator deletion. Removal names person, list and consequences. Keep link revocation solely in invitation management. |
| Recover | Restore the correct branch | Delete access required. Use the row arrow for one-tap restore. Name and art open preview. Include action, name and available location in the accessible name. Take deadlines from real configuration. |
| Account | Find identity and settings quickly | Name as heading. Tap to edit. Keep full identifiers, email verification, appearance, Instagram pairing, support, channel, legal links and sign-out. Account → Categories handles zero, one or several lists. |
| Notifications | Compare delivery channels without duplicate rows | One row per activity, phone and email columns named once, weekend reminder separately. Omit «فعالیت بقیه اعضا». Separate current phone setup from account settings. Preserve email unsubscribe. |
| Welcome → email → name | Return to the intended task after verification | Keep existing welcome. Direct sign-in uses the wordmark. Show linked destination when needed. Separate email and code screens, correct address, paste, resend and expiry. Single visible question «اسمت چیه؟». |
| Password and signup | Recover or create an account without losing context | Recovery beside the password label. Use verified email, then code and new password together. Signup groups name with email, username with password, then email verification and explicit confirmation. Respect feature availability. |
| Privacy and terms | Get an answer and keep reading | Expand multiple topics independently. Retain the full text, actual configured durations, cross-links and reading position. |

### Rules across screens

- **Back.** Preserve the actual origin, explicit filters, position and focus. For Map, keep bounds, zoom and selected pin or group. For Pick, keep the suggestion, round and originating scope. For History, keep the exact outing and category. Categories returns to Settings or Account and its list selector as appropriate. Recheck access after sign-in or changes elsewhere. Fall back to the nearest available parent.
- **Group interest.** On shared lists of two or more, each current member counts once and several places can show «همه». Put «انتخاب‌های مشترک» in the existing list menu when unanimous places are available. It narrows the view to eligible unanimous places. Return to the prior filters and position on exit. A solo list shows a star only for strong interest. Keep these controls within the existing availability rules for voting.
- **Visits.** Use «دوباره هم بریم» to reopen a completed place while preserving its history. «رفتیم» records a visit on an upcoming place. Keep the existing path for a repeat visit in v1. Leave the proposed direct shortcut on completed places for future evaluation. Never turn reopening into a visit or silently reopen to create one. Only people with visit access may change visits.
- **Multiple categories.** Count each place once per matching category, once overall and once in Pick, even if it belongs to several categories. One pin, one history. Deleting a category removes just that association. Keep all remaining assignments on restore. Match category names at the destination without silently creating new ones.
- **Inbox.** Selecting multiple lists stages a single confirmation. Show additions per destination and the number of distinct posts leaving. Skip existing records without changing them. Retain an original in Inbox when every destination skipped it. Block an empty send. A refusal must leave the whole batch untouched. On uncertainty keep the selection and check the original operation. Offer Undo only when a valid receipt can reverse the whole change.
- **Saved places.** Keep a menu even for Copy alone. Copy requires Inbox access, Move additionally needs source Delete, upcoming status and no previous visits. Require destination Add and one explicit destination. Never transfer group notes, previous outings or votes. Distinguish a shared manual link from an imported post and cover restricted to members with Inbox access.

**Implementation dependencies.** The current services support a single category and a single filing destination per operation. Multiple categories, coordinated filing and receipt lookup must work safely across both editions before enabling them. Verify round history, exact return targets, permission changes, visit eligibility and recovery metadata against real services. Connected examples simulate these cases. Keep conditional Instagram import and its code, expiry, review and fallback routes where enabled.

## 5 · Words and feedback

Use the [Persian guide](../../docs/ux-writing.md) for voice and mechanics. Keep singular conversational instructions, familiar nouns, Persian digits and tabular numbers. Use Jalali dates. Isolate Latin URLs, emails and exact codes LTR. Preserve user-entered names. Use Persian ی and ک and half-spaces. Prefer 1–4 words for controls. Keep instructions only if they prevent a mistake, explain a consequence or supply a way forward.

**Redesign overrides.** Omit the old Pick vote sentence and the member strip. Use the restore arrow for deleted places. Use «بازیابی» in the preview, accessible action and immediate recovery message. Reserve «لغو انتقال» and «لغو کپی» for undoing transfers.

| Key | Component or state | Persian copy | Action or condition |
| --- | --- | --- | --- |
| list.add | Central plus, accessible name | افزودن جا | Open the sheet when permitted |
| pick.open | Toolbar | یکی انتخاب کن | Keep «یکی برامون انتخاب کن» on its page |
| interest.strong | Star selected | حتماً بریم | Change strength, retain one vote |
| notice.offline | Confirmed disconnection | اینترنت قطع شده · تلاش دوباره | Check connectivity, never replay a write |
| transfer.note | Existing note on Move | یادداشت منتقل نمی‌شه. | Before confirmation, only when relevant |
| save.unknown | Uncertain result | نتیجهٔ ذخیره مشخص نشد. | Offer a check only if reliable |
| place.restore | Recovery arrow, accessible name | بازیابی کافه فردوسی، خیابان فردوسی | Substitute actual place and available location |

| Evidence | Response |
| --- | --- |
| First load / refresh | Reserve expected structure on first load. Keep useful content during refresh. |
| Empty / all visited / no filter match / no map pin | Give the relevant next action, such as Add, History, clear filters or List. Never present a service failure as an empty result. |
| Invalid field or permission change | Put the correction beside the field or affected action. Preserve drafts. Recheck eligibility before commitment. |
| Confirmed failure / uncertain save | A refused write can be corrected and retried. An unknown outcome must be checked first. Prevent a second submission while pending. |
| Known outage | Notice B sits above the toolbar, with a yellow signal on the right and retry on the left. No full-screen takeover. A single service failure stays local. |
| Competing feedback | One message area. Prioritize a still-valid, expiring Undo. Return to the outage if it persists. Defer passive success and install suggestions. Show recovery when Undo expires or fails. |
| Page blocked | Illustrate only when the task is blocked. Keep a recovery path and a minimal global fallback if the shell fails. |

## 6 · Change and validation

Use the migration plan for the proposed first trial, compatibility checks, route coverage and decisions about expanding access.

**Reversibility.** Preserve the current interface for the trial. A switch back must keep data, authorization, destinations and pending work intact without requiring a new build. A named source snapshot alone is insufficient. Use the feature review and rollback checklist before expanding access. Retirement of the current edition requires an explicit owner decision.

**Motion is deferred.** The motion study and timings are experiments. Keep stable identity, focus, interruption handling and reduced motion. No behavior depends on animation finishing.

**Validate through use.** Watch whether people find the plus, star, Pick details, shared choices and recovery arrow unaided. Check real filter frequency before promoting filters further. Test mixed permissions, overlapping feedback, dark illustrations, large text, device keyboards and safe areas. These are trials of the defaults above. They do not require additional design decisions before prototyping.

**Maintenance.** Reuse a role or component before adding one. When a new case genuinely needs an exception, record the specific problem, the smallest rule that solves it and the affected surfaces. Update the guide, sample and review example together. Keep prior studies as history.
