# Iranian UX writing benchmarks for باهم بریم

Researched: 2026-10-30. Purpose: ground a reusable Persian UX writing guide in observable Iranian product copy. Implementation guide: [../ux-writing.md](../ux-writing.md).

## Product context and scope

باهم بریم is a shared wishlist of places for friends and couples: save places together, choose where to go, and record visits. It is not public event discovery, matching strangers, booking accommodation, or a navigation service. This follows the repository's [README](../../README.md) and [DESIGN.md](../../DESIGN.md). Benchmark products contribute writing patterns; their business models and feature promises do not transfer.

This is a qualitative review of five products' accessible first-party web pages. It is not user research, a ranking of Iranian apps, or evidence that one register works for all Iranian users. Extracted page text confirms wording but does not establish its visual prominence, mobile layout, or behavior. No authenticated flows or live error states were inspected. Quoted text below is deliberately short and retains the source's spelling. User reviews and listing titles were excluded as evidence of brand voice.

## Evidence by benchmark

### 1. Divar: concise controls inside a dense interface

**Observed surface:** public Tehran listing/search UI, rather than an editorial article. Exact examples: «جستجو در همهٔ آگهی‌ها»، «ثبت آگهی»، «انتخاب محله»، «انصراف». [Source: Divar Tehran](https://divar.ir/s/tehran), accessed 2026-10-30.

**Interpretation:** the search field names what is searched; action labels name the operation; filtering names a concrete user concept. This supports short, predictable controls for باهم بریم. It does not demonstrate a rule that every button must use an infinitive or that all sentences should be formal.

**Transfer:** name the object when context needs it, keep routine labels compact, and make search scope apparent. Do not borrow marketplace concepts such as advertisement publication or seller contact.

### 2. Jabama: personal invitation, neutral form vocabulary

**Observed surface:** public homepage search widget. Exact examples: «مقصد سفرت کجاست؟»، «تاریخ ورود»، «تاریخ خروج»، «انتخاب تاریخ»، «تعداد نفرات». [Source: Jabama homepage](https://www.jabama.com/), accessed 2026-10-30.

**Interpretation:** a conversational singular possessive can sit naturally above plain field labels. Warmth does not require turning every piece of interface text into a chatty sentence. The observed question is especially relevant to deciding where to go together.

**Transfer:** use a familiar question at a decision point; use stable nouns for fields. Do not import reservation vocabulary, discount pressure, accommodation guarantees, or booking functionality into a wishlist.

### 3. Balad: precise place actions and meaningful action boundaries

**Observed surface:** public place-detail UI. Exact examples: «مسیریابی»، «تماس»، «اشتراک‌گذاری»، «افزودن تصویر»، «ویرایش اطلاعات»، «درخواست حذف مکان». [Source: Balad place detail](https://balad.ir/p/%DA%A9%D8%A7%D9%81%D9%87-%D8%B1%D9%88%D8%A8%D8%B1%D8%AA%D9%88-tehran-nei-pasdaran_coffee-shop-4ctFksRaCpebRg), accessed 2026-10-30.

**Interpretation:** place actions are named literally. In particular, requesting removal is described differently from directly removing something. This is a useful example of matching a label to the operation's actual authority and effect.

**Transfer:** distinguish removing a saved place from editing a real-world place, sharing a link from granting access, and leaving a shared list from deleting it. These are recommendations for باهم بریم, not claims that Balad implements its list permissions the same way. Do not claim built-in routing if the app only opens another service.

### 4. Neshan: conversational discovery, descriptive feature language

**Observed surface:** marketing homepage, not the map app. Exact examples: «با هم بهترین مسیر رو پیدا می‌کنیم.» and «هرجا و هرجور می‌خوای بری از نشان بپرس!». [Source: Neshan homepage](https://neshan.org/), accessed 2026-10-30.

**Observed surface:** first-party feature overview. Example: «نمایش مکان‌های دیدنی، رستوران‌ها، کافه‌ها و جاذبه‌های اطراف». [Source: Neshan features](https://neshan.org/features/), accessed 2026-10-30.

**Interpretation:** the homepage provides evidence that everyday forms such as رو and می‌خوای appear in a mainstream Iranian product's public voice. The feature overview uses descriptive language. Neither page verifies the map app's save, sign-in, permission, or failure wording.

**Transfer:** conversational verbs fit discovery and togetherness. Descriptive nouns fit categories and capabilities. Do not copy the navigation promise, marketing exclamation marks, or claims of finding the best route into routine app states.

### 5. Evand: a useful contrast in authentication register

**Observed surface:** public registration form. Exact examples: «با ایمیل خود ثبت نام کنید.»، «نام»، «نام خانوادگی»، «ایمیل»، «عضویت». [Source: Evand registration](https://evand.com/registration), accessed 2026-10-30.

**Interpretation:** this is a more formal instruction than Jabama's search question. It still states a concrete method and uses straightforward field names. The comparison argues against treating Iranian UX writing as one uniform level of formality.

**Transfer:** be explicit about the sign-in method and keep fields plain. For باهم بریم, the warmer singular register is a product choice; Evand's wording is not evidence for switching to formal plural just because the screen is authentication. Do not copy its password requirement into an email-code flow.

## Synthesis for this app

The following are recommendations derived from the comparison and the product's own job; they are not quoted brand guidelines or validated preference findings:

1. **Use everyday Iranian Persian with calm precision.** Warm singular instructions suit saving and choosing places with people you know. Keep labels literal. A useful combination is Jabama's approachable question, Divar's compact controls, and Balad's explicit action meanings.
2. **Put warmth where it helps someone start or decide.** Welcome, first empty state, and choosing a place can sound social. Settings, authentication, and failures should remain easy to scan. Change emotional temperature without randomly switching between تو and شما.
3. **Let the shared activity supply the personality.** Natural concepts such as going together, choosing one place, and having visited it are stronger than invented slang, emoji, slogans, or jokes in every message.
4. **Use familiar objects consistently.** Pick one app term for a saved place, one for a shared list, and one for a recorded visit. Iranian products differ in terminology; copying several products verbatim would create inconsistency.
5. **Treat consequences as facts.** The AI must receive permission rules, operation scope, and recovery options before writing invitations, removal confirmations, privacy text, or errors. Benchmark tone cannot establish what the app actually does.

Candidate voice statement: **«مثل یک دوست که کمک می‌کند با هم تصمیم بگیریم؛ کوتاه، خودمانی و روشن.»** This is newly written for باهم بریم, not a benchmark quotation.

## What this research does not establish

- No live empty states, toast messages, destructive confirmation dialogs, or validation errors were captured. Templates for those states must be presented as original proposed copy and checked against local behavior.
- No inference about generation, region, gender, or all Iranian users' preference is justified by these pages.
- Neshan's map web app and Snapp's passenger PWA returned JavaScript-only content in this research tool; Snapp's homepage failed with a redirect loop. Snapp therefore contributes no verified microcopy to these findings. Alibaba's homepage fetch timed out and was also excluded.
- App-store screenshots, blog tutorials, user comments, and third-party UX commentary were not used to fill those evidence gaps.

## Lightweight validation before broad adoption

Try the proposed register on the real welcome, first empty list, add-place flow, invite, and delete confirmation. Ask Iranian Persian speakers to explain the next action and who is affected by it. Check whether phrases sound natural aloud, whether singular address feels appropriate, and whether users distinguish leaving a list from deleting one. Review on the actual narrow RTL screen; character counts alone do not demonstrate fit.
