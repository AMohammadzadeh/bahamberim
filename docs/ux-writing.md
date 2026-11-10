# با هم بریم — UX writing guide

Working style, 2026-10-30. For Iranian Persian (`fa-IR`) on a phone. Based on the app's existing language and first-party Iranian product benchmarks; this is a design recommendation, not a claim that all Iranian users prefer one voice. It has not been tested with users. This guide defines copy; it does not change screens or product behavior.

## Voice

**فارسی روزمره، صمیمی و روشن؛ با کلمه‌های آشنا و قدم بعدی مشخص.**

Sound like someone helping friends decide where to go. The product is a shared wishlist of places for friends, couples, family, or one person. Its jobs are saving places, choosing where to go, and remembering visits.

Use conversational sentences with familiar, neutral labels. Warmth comes from relevance and natural phrasing. Keep jokes, sales language, and exaggerated celebration out of task flows.

| Layer | Preferred Persian | How to apply it |
| --- | --- | --- |
| Navigation and fields | لیست‌های من · نام جا · دسته‌بندی | Short, stable nouns; no sentence needed |
| Standard actions | ذخیره · ویرایش · افزودن جا · انصراف | Familiar action labels; include the object when context is ambiguous |
| Guidance | اسم جا رو جست‌وجو کن. | Conversational verbs and direct instructions |
| Social moments | آخر هفته کجا بریم؟ | A little warmth when choosing or recalling places |
| Errors and consequences | این کد دیگه معتبر نیست. دوباره کد بگیر. | Calm, specific, useful; no banter |

### Why this direction

These are observations of public surfaces, not the brands' internal style guides:

- [Divar's public interface](https://divar.ir/s/tehran) provides a reference for concise labels and recognizable actions.
- [Jabama's public search interface](https://www.jabama.com/) pairs a conversational destination prompt with neutral date and guest labels. This is the closest reference for balancing leisure and task clarity.
- [Balad's public place interface](https://balad.ir/p/%DA%A9%D8%A7%D9%81%D9%87-%D8%B1%D9%88%D8%A8%D8%B1%D8%AA%D9%88-tehran-nei-pasdaran_coffee-shop-4ctFksRaCpebRg) provides a reference for concrete place-related actions.
- [Neshan's public website](https://neshan.org/) provides conversational language for explaining location-related benefits. Its homepage is marketing evidence, not proof of its app's error wording.

**Our synthesis:** Jabama's balance of conversational prompts and neutral controls, Divar's brevity, and Balad's concrete actions, adapted to the existing social language of با هم بریم. Do not reproduce another product's personality wholesale. See [benchmark evidence and limitations](research/iranian-ux-writing-benchmarks.md).

## Address and perspective

- Address the person as singular, usually without an explicit pronoun: «اسم لیست رو بنویس»، «می‌تونی». Use «تو» only when the contrast needs it.
- Use colloquial «رو»، «می‌تونی»، «می‌خوای»، «نمی‌شه» in sentences. Keep nouns such as «ویرایش»، «تنظیمات» and «انصراف» familiar and neutral. This mix is deliberate.
- «یه» is available in a friendly helper sentence; use «یک» in quantities or consequences where precision matters. Avoid stretching every word into phonetic slang.
- «ما» or an implied app voice describes an app operation: «چیزی پیدا نکردیم». «برامون» and «رفتیم» represent the users' shared activity. The app is not one of the friends.
- Use group language only for group activity: «جاهایی که با هم رفتید». Instructions to the person remain singular. Support solo lists and unknown relationships; use «اعضای لیست» where membership matters, rather than assuming a partner or friend.
- Keep existing signature labels: «شروع کنیم»، «یکی برامون انتخاب کن»، «یکی دیگه»، «رفتیم». Their shared perspective is intentional.

## Tone by situation

| Situation | Writing pattern | Example authored for this app |
| --- | --- | --- |
| Welcome | Benefit, then start | جاهایی که می‌خوای بری رو یک‌جا جمع کن. / شروع کنیم |
| Empty list | State, useful next step | هنوز جایی توی این لیست نیست / اولین جا رو اضافه کن |
| Choosing | Light and decisive | یکی برامون انتخاب کن / یکی دیگه |
| Successful save | Short factual result | جا اضافه شد |
| Invalid field | Name the field and correction | ایمیل رو به شکل name@example.com بنویس. |
| Search returned no matches | Explain the result, offer a working alternative | جایی با این اسم پیدا نکردیم. / افزودن روی نقشه |
| Search service failed | Explain the failure; distinguish it from zero matches | جست‌وجو انجام نشد. دوباره امتحان کن. |
| No filter matches | Name the scope, allow recovery | با این فیلترها جایی پیدا نشد. / پاک کردن فیلترها |
| Expired invite | State expiration, identify recovery | این لینک دعوت دیگه معتبر نیست. از کسی که دعوتت کرده لینک جدید بگیر. |
| Permission denied | Explain the actual rule | فقط سازندهٔ لیست می‌تونه این تنظیم رو عوض کنه. |
| Unknown error | State the problem without guessing its cause | مشکلی پیش اومد. دوباره امتحان کن. |

These are copy patterns, not instructions to add buttons or features. Use an action only when that surface actually offers it. Use retry only when repeating the operation is appropriate. When a save may have succeeded but its result is unknown, prefer «نتیجهٔ ذخیره مشخص نشد. لیست رو بررسی کن.» over claiming it failed or asking for another save.

A choice that changed elsewhere (another tab or phone) since the screen loaded: show the current state and say «این انتخاب تغییر کرده بود. دوباره بررسی کن.». A form from a page opened before a release that changed it: «این صفحه قدیمیه. صفحه رو تازه کن و دوباره امتحان کن.». A save refused during a short planned maintenance window, when nothing was written: «الان نمی‌شه چیزی ذخیره کرد. چند دقیقه دیگه دوباره امتحان کن.» (no cause, no promise of a time beyond «چند دقیقه»).

## Product vocabulary

| Concept | Canonical copy | Boundary |
| --- | --- | --- |
| Brand | با هم بریم | Always with a space, as in the logotype (owner, 2026-11-06); never «باهم بریم». The Latin name is BahamBerim |
| Saved place | جا؛ نام جا؛ افزودن جا | Use «موقعیت» for coordinates or position, not as a synonym for the saved record |
| Shared collection | لیست؛ لیست‌های من؛ لیست جدید | Keep «لیست» throughout the product |
| Place type | دسته‌بندی؛ دسته‌بندی‌ها؛ بدون دسته‌بندی | Never «نوع» (owner, 2026-11-07). Defaults remain «رستوران»، «کافه»، «دیدنی»; preserve user-created names |
| Want / strong want | بریم؛ حتماً بریم | A member's own choice on a place (#240), never «اولویت», «می‌خوام» or «منم». Seat accessible names say what the tap does: «بریم: {نام جا}»، «حتماً بریم: {نام جا}»، «برداشتن بریم: {نام جا}». Brief messages: «حتماً بریم» when your seat becomes strong; «هر دو گفتید بریم» (two members) / «همه گفتید بریم» when your tap completes agreement; none on a plain tap and none on a one-member list. Never write that another member is or will be told |
| Who said «بریم» | {نام} گفته بریم؛ {نام} گفته حتماً بریم؛ {نام} و {نام} گفتن بریم؛ N نفر گفتن بریم؛ تو و {نام} گفتید بریم؛ تو و N نفر دیگه گفتید بریم؛ فقط تو گفتی بریم؛ فقط تو گفتی حتماً بریم؛ هر دو گفتید بریم؛ همه گفتید بریم | Place details, beside the seats, exactly as `detailsLine` in `src/lib/people.ts` builds them. Only a line about a single person carries «حتماً»; elsewhere the solid seats show strength. One-member list: «حتماً بریم» beside your strong seat, otherwise no line. Rows show the word «همه» instead of seats when every member of a list of three or more wants it |
| Who said «بریم», pick-one | {نام} گفته بریم؛ {نام} و {نام} گفتن بریم؛ N نفر گفتن بریم؛ with your own «بریم» add «هم» (and «دیگه» after «N نفر»): «سارا و رضا هم گفتن بریم»، «۳ نفر دیگه هم گفتن بریم»؛ only you: «تو گفتی بریم»؛ one-member list, strong: «حتماً بریم» | Under the chosen place, as `pickLine` builds it; nobody: no line |
| Members strip | فقط تو؛ سارا و تو؛ تو و N نفر دیگه | Beside the members' seats under the list name; the dashed invite seat's accessible name is «دعوت به لیست» |
| Unvisited / visited tabs | نرفته‌ها / رفته‌ها | Narrative status may be «هنوز نرفتیم» / «رفتیم»; avoid a third tab name such as «رفته‌ایم» |
| Record a visit | رفتیم | Opens the visit sheet; use «ثبت بازدید» for committing the form when an explicit label is needed |
| Return to unvisited | دوباره هم بریم | Reopens the place for another visit; preserve past visits |
| Choose a place | یکی برامون انتخاب کن | Selects among the current eligible places; it is not an AI recommendation |
| Choose a place, bottom-bar tab | یکی انتخاب کن | Short form for the tab label only; the screen it opens keeps the title «یکی برامون انتخاب کن» |
| List creator / participants | سازندهٔ لیست / اعضای لیست | Do not substitute an undefined «مدیر» role |
| Join | پیوستن به لیست | For a signed-out person whose action signs in first: «ورود و پیوستن» |
| Invitation | لینک دعوت؛ کپی لینک؛ لغو لینک دعوت | Include «لینک دعوت» in revocation copy so it cannot be mistaken for removing members |
| Navigation | مسیریابی | For opening a navigation app; a map preview is «نمایش روی نقشه» |
| Cancel a dialog | انصراف | Predictable across dialogs; replace the existing casual «بیخیال» in a future copy pass |
| Restore a place | برگردون | Use the same label in the undo toast and the deleted-places section |

## Consequences and product truth

Give the object, the effect on other members, and the recovery rule when relevant. A short destructive button still names its object: «حذف جا»، «حذف لیست»، «حذف عضو». Cancellation stays «انصراف».

**Place deletion template**, only when the caller has verified the recovery window and permission:

> «{place_name}» از لیست حذف بشه؟
>
> این جا از لیست همهٔ اعضا حذف می‌شه. تا {restore_days} روز می‌تونی از تنظیمات لیست برش گردونی.
>
> حذف جا · انصراف

If the person cannot restore it, describe the verified recovery route and who can use it; do not promise «می‌تونی». The place's deletion affects the shared list, not just this person's view.

**List deletion template**, when no user-facing restore path exists:

> لیست «{list_name}» حذف بشه؟
>
> همهٔ اعضا دسترسی به این لیست و جاهاش رو از دست می‌دن. نمی‌تونی این لیست رو برگردونی.
>
> حذف لیست · انصراف

Before generating copy, verify the facts that affect it:

| Topic | Inspect | Writing consequence |
| --- | --- | --- |
| Sign-in channel, code length and expiry | `src/lib/config.ts`, `src/lib/core/auth.ts`, active sign-in flow | Use supplied `{code_length}` and `{expiry_minutes}`; label email as email, not SMS; report a send only after success |
| Place recovery | `src/lib/config.ts`, `src/lib/core/places.ts`, list permissions | Derive `{restore_days}`; confirm the person's permission and available restore surface |
| Shared permissions and invites | `src/lib/core/lists.ts`, `src/lib/core/invites.ts` | Generate abilities from actual permissions; an invite link exposes a preview, so do not promise that only members can see anything |
| Pick-one behavior | `src/lib/core/pick.ts` | The selection is random, weighted by the members' «بریم» (every to-do place in the filter can come up); avoid «بهترین جا» or claims of personalization |
| «بریم» and notifications | `src/lib/core/wants.ts`, `src/lib/core/notify.ts` | Wants send no notification of any kind; never write that someone was or will be told |
| Weekly reminder suggestions | `src/lib/core/reminders.ts`, `wantRanks` in `src/lib/core/wants.ts` | Places still to do, ordered by what the members said «بریم» to (newest first while that is off); the email names places and lists, never who said «بریم»; never call them "the best places" |
| Distance | `src/lib/core/geo.ts`, `src/lib/format.ts` | Distance is straight-line, not travel distance or journey time; explain «فاصلهٔ مستقیم» where needed |
| Location and privacy | `src/components/use-location.ts`, the requesting flow and providers | Check the whole data flow before making a privacy claim; browser storage alone does not prove coordinates never leave the device |
| Revisit and history | `src/lib/core/visits.ts`, `src/lib/core/places.ts` | Distinguish recording a visit, reopening a place, and deleting a place |

Source code and the active flow establish current behavior. [DESIGN.md](../DESIGN.md) establishes the intended screen hierarchy. [The original spec](spec.md) contains older decisions; check discrepancies instead of copying its numbers or promises. Examples here do not authorize behavior changes.

For an unknown error, do not diagnose the user's internet, claim an email reached their inbox, or promise «چیزی پاک نشده». State only what the system knows. Link parsing can extract supported map information; it does not understand an Instagram reel's contents.

## Persian mechanics and length

- Use Persian «ی» and «ک». Use half-spaces: «می‌تونی»، «نمی‌شه»، «لیست‌ها»، «حذف‌شده»، «ثبت‌نام»، «جست‌وجو». Use «تأیید» consistently and the chosen ezafe form «سازندهٔ لیست» in authored UI copy. Preserve user-entered names.
- Show interface quantities in Persian digits: «۳ جا»، «۵۰۰ متر»، «۱٫۲ کیلومتر». Use the app's date and number formatters; dates shown as app content use the Persian calendar. Preserve Latin identifiers, email addresses, URLs, and codes whose exact representation must be copied. Keep those runs left-to-right within the RTL interface.
- Use «،»، «؟» and ««…»». No final period on a button, label, toast fragment, or short standalone heading. Complete helper sentences and error sentences take periods. Reserve an exclamation mark for an established positive label such as «بریم!»; no repeated punctuation or emoji in task copy.
- Aim for 1–4 words on a button, 3–7 in a heading, and one short helper sentence. These are drafting targets, not truncation rules. Consequences and recovery information take precedence over brevity.
- Keep field labels visible and mark optional fields with «(اختیاری)» on form fields only, not on read-only headings that show the saved value. An accessible name must contain the visible action wording; add the object if necessary, such as «حذف جا: {place_name}».
- **Placeholders** (owner decision, 2026-10-30):
  1. Default to none. The visible label already says what to enter.
  2. Use one only to show a format people may get wrong, and show the format, not content: `name@example.com`, `https://…`.
  3. Never use a real business, person, brand or account as an example (no «مثلاً باروکال»). It reads as a recommendation or a prefilled value and goes stale.
  4. Never hint at something the product does not do (for example a reel whose contents the app cannot read).
  5. A placeholder never carries the only label or a critical instruction, and it looks empty (secondary text colour).
- Do not add helper text that only restates what the title, label or button already make clear, and do not list features as «به‌زودی».
- Check the rendered phone layout with long Persian names, multiple counts, and mixed Persian/Latin text before calling a copy implementation complete.

## Existing copy: priorities for a future pass

This task has not changed application strings.

| Current wording and location | Recommended direction | Reason |
| --- | --- | --- |
| «بیخیال» in place/list dialogs | «انصراف» | Consistent, recognizable cancellation |
| «بردیمش به بخش «رفته‌ایم»» in `src/components/visit-sheet.tsx` | «بازدید ثبت شد» | Matches the result without inventing another section name; also fits the go-again branch |
| «اینترنتت رو چک کن… چیزی از جاهات پاک نشده» in `src/app/error.tsx` | «مشکلی پیش اومد. دوباره امتحان کن.» with an appropriate retry action | The generic error boundary does not establish the cause or data state |
| «این جا از لیست همهٔ اعضا پاک می‌شه» in the place-delete dialog (currently written with «همه‌ی») | State shared deletion and the verified restore route together | Makes the consequence and recovery understandable |

## AI workflow and reusable prompt

When working in this repository, read this guide before drafting user-facing Persian. Read the benchmark note only when explaining or reconsidering the voice. For a new screen or state:

1. Establish the person's task, component, known state, available actions, permissions, and facts the copy must convey. Inspect the owning code when available.
2. Choose terms from the vocabulary and tone from the situation table. Write one recommended version; give alternatives only when requested.
3. Check every factual promise, pronoun, term, next step, and length target. If a missing fact changes a consequential message, flag it in an author note and keep that message a template. Do not put unresolved placeholders or internal notes into production UI.
4. Return a table of `key | component/state | Persian copy | action/condition`. Note unresolved facts separately. A draft is complete when every requested state has copy, each action exists, vocabulary is consistent, and consequential claims have evidence. An implementation also needs visual review.

Copy this prompt into another AI, with this guide attached or pasted:

```text
Write Persian UX copy for با هم بریم using the attached UX writing guide.
It is a shared wishlist of places for friends, couples, families, or solo use.

Task/screen: [describe]
User's immediate goal: [describe]
Components and states to cover: [list]
Available actions and their exact effects: [list]
Verified facts, permissions, limits, and recovery routes: [supply]
Space constraints: [supply, or use the guide's drafting targets]

Use everyday Iranian Persian in sentences and familiar neutral control labels.
Address the person in singular; use shared language for shared activities.
Follow the guide's vocabulary, Persian mechanics, and tone by situation.
Preserve the requested behavior and established signature labels.
For errors and deletion, state the known result and a working next step.
Keep quantities and promises grounded in supplied facts or inspected code.
Flag missing consequential facts separately and leave those drafts as templates.

Return one recommended version as:
key | component/state | Persian copy | action/condition
Then list unresolved facts, if any. Keep author notes out of the UI copy.
```

## Review examples

These are original examples for با هم بریم, not quotations from benchmark products.

| Avoid in this app | Prefer | Why |
| --- | --- | --- |
| لطفاً نسبت به درج نام مکان موردنظر اقدام نمایید. | اسم جا رو بنویس. | One direct instruction |
| اوپس! یه چیزی قاطی کرد! | مشکلی پیش اومد. دوباره امتحان کن. | Calm error and recovery |
| شما مجوز لازم جهت انجام این عملیات را ندارید. | فقط سازندهٔ لیست می‌تونه اسمش رو عوض کنه. | Gives the verified rule for this action |
| بهترین مقصد رو با هوش مصنوعی برات پیدا کردیم! | یکی برامون انتخاب کن | Matches the current selection feature |
| اولین خاطرهٔ فراموش‌نشدنیتون رو همین الان بسازید! | اولین جا رو اضافه کن | Concrete task, natural warmth |

Revisit these choices after observing Iranian Persian speakers complete the save → choose → record-visit flow. Check whether people can explain sharing effects, recover from an error, and identify the next action without help. Treat the benchmark synthesis as a starting point for that validation.
