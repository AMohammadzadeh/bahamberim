# App icon design: theory, platform rules, and directions for BahamBerim

Scope: a meaningful icon for BahamBerim (باهم بریم), an RTL Persian shared wishlist of places, installed as a PWA. Rejected so far: pin+heart, generic pins/route, ب with dot/sparkle, bookmark with sparkle. Colour is out of scope here.

Legend: **[P]** = primary/first-party source fetched. **[S]** = secondary (blog/article). **[U]** = could not verify from a source; treat as general knowledge.

## 1. Apple (iOS/iPadOS/macOS)

Source: Apple HIG "App icons" (content read from Apple's JSON feed of the page): https://developer.apple.com/design/human-interface-guidelines/app-icons **[P]**. Layers/testing: WWDC25 "Create icons with Icon Composer" https://developer.apple.com/videos/play/wwdc2025/361 **[P]**.

- One idea: "Find one concept or element that captures your app's essence, and express it with a minimal number of shapes." Simple background (solid or gradient); illustration, not photos.
- Avoid extremely thin lines and sharp corners; they vanish at small sizes. Prefer filled, overlapping shapes.
- Text: only when essential to the brand. A mnemonic such as the first letter is allowed. Convert any text to outlines.
- Shape: supply a square 1024x1024 layout; the system applies the rounded-rectangle mask. Do not pre-mask. Centre the primary content. Use the grids in Apple's templates.
- Layers: background plus one or more foreground layers (Icon Composer). Clean edges, no custom shadows, bevels, glows (system adds them). Flat, opaque source art.
- Variants: default, dark, clear, tinted. "Keep core visual features consistent across all appearances"; tinted/clear are subdued, so the mark must work as a mono shape (WWDC25: set a key element to white, map others to grays).
- Testing: preview all six appearances, on different backgrounds, "look up close and down small".
- Don't replicate UI components or screenshots.

Implication: the mark must be a single filled silhouette readable in grayscale; no fine strokes.

## 2. Google / Android

- Adaptive icons: https://developer.android.com/develop/ui/views/launch/icon_design_adaptive **[P]**. Layers are 108x108 dp; the outer 18 dp per side is reserved for masking/parallax; the inner 66x66 dp is never clipped; logo should be 48-66 dp. Foreground + background layers (vectors preferred); optional monochrome layer for Android 13+ themed icons (tinted by wallpaper). Note: the "72 dp" figure is just 108-2x18, but the safe zone Google states is 66 dp.
- Google Play listing icon: https://developer.android.com/distribute/google-play/resources/icon-design-specifications **[P]**. 512x512 32-bit PNG, sRGB, <=1024 KB, full square (Play applies the mask, corner radius 30%), no baked shadow, avoid transparency (use solid background), no ranking/promo text or misleading graphics.
- Material product-icon principles page (m2/m3.material.io) could not be fetched (JS-rendered). **[U]**

## 3. PWA / maskable

- web.dev maskable icons: https://web.dev/articles/maskable-icon **[P]**. Key content must sit in a centred circle of radius 40% of the icon width (outer 10% may be cropped). Use `"purpose": "maskable"` as a separate entry rather than `"any maskable"` (avoids excess padding). Check with Chrome DevTools > Application and https://maskable.app.
- MDN define app icons: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Define_app_icons **[P]**. Example sizes 72/128/144/192/512 PNG; design at 1024 or SVG; maskable icons need an opaque full-bleed background; safe circle diameter 80% of the icon; make simpler variants for small sizes; app icon is separate from the favicon.
- Practical set (consistent with the above): 192 and 512 `any`, 512 (and 192) `maskable`, 180 apple-touch-icon, favicon SVG/32. Exact "required" set is not mandated in these pages; Chrome install criteria (192+512) are **[U]** from these sources.

Implication: design the glyph to live inside a ~66-72% central area; the same artwork then survives iOS rounded square, Android circle/squircle, and maskable.

## 4. Logo/icon theory

Primary-ish: Apple's "one concept, minimal shapes" above is the strongest first-party statement; WWDC 2026 session says simplicity lets an icon scale and hold presence, test at every size (https://developer.apple.com/videos/play/wwdc2026/8012/, seen only in search snippet **[U]**).

Secondary (**[S]**, reputable but not first-party):
- Simple, memorable, timeless, versatile, appropriate: the standard five-criteria checklist (Paul Rand/Wheeler tradition). Overview: https://www.smashingmagazine.com/2009/08/vital-tips-for-effective-logo-design/ and https://cieden.com/book/atoms/logo/principles-of-logo-design. Test: can it be grasped in a second or two?
- Figure-ground / negative space / closure: the mark gets memorable when the viewer completes it (FedEx arrow between E and x; two images sharing one shape). https://www.smashingmagazine.com/2016/05/improve-your-designs-with-the-principles-of-closure-and-figure-ground-part-2 and https://uxplanet.org/exploring-the-gestalt-principles-of-design-6f63d0200b2b
- Gestalt (proximity, similarity, closure, common region) per NN/g: https://www.nngroup.com/articles/gestalt-proximity/ (article covers UI generally, not icons). Useful here: two things placed close = "together" (proximity); one outline around two shapes = "shared" (common region); similar shapes of different colour = "two people, one group" (similarity).
- Distinctiveness / avoiding category clichés, metaphor development, and competitor-adjacent home-screen testing: widely taught but I did not find a single primary source. **[U]**

How to test (combining the above): view at 1024, 60, 40, 29, 16 px; grayscale; mono white-on-one-colour (tinted mode); inside circle mask at 80%; on a real home screen between maps/dating/notes apps; blur test (squint); the "describe it in five words" test.

## 5. Persian/Arabic script and Iranian apps

- Findings are thin. Sources found are about Arabic/Latin bilingual logos: avoid merely mirroring a Latin design; explore several Arabic-native solutions; the script is cursive and unicase so fitting it to blocks is hard; match weight and x-height when pairing with Latin; outline text because design tools mishandle shaping (https://blog.29lt.com/2023/03/22/balmain-arabic-logo/, https://cyberorient.net/2020/12/15/the-script-does-not-respond-arabic-scripts-difficulties-in-the-digital-realm-a-visual-approach/, https://www.myfonts.com/de/pages/linotype-shilia/ for a Kufic-grid example) **[S]**.
- Nothing found on Persian-specific icon practice, and no design-rationale for Snapp, Digikala, Divar, Balad, Neshan. Digikala's identity page only links a PDF guide (https://www.digikala.com/mag/digikala-logo-visual-identity/); Snapp's 2019 rebrand coverage (https://digiato.com/article/2019/02/04/لوگوی-جدید-اسنپ-رونمایی-شد/) gave no visual rationale in what I read. **[U]**
- Reasoned (not sourced) guidance: a single Persian letter is a legitimate "mnemonic" under Apple's text rule, but the owner already rejected ب; connected-script words don't survive 16-60 px, and nuqta (dots) are the first detail lost. A non-letter symbol also avoids RTL/LTR mirroring questions, but check that any directional motif (arrow, path, steps) reads as forward in RTL (leftward progress). **[U]**
- Observation to verify manually: the Iranian apps named are all commonly known for a simple symbol or lettermark on a flat colour; confirm by looking at them on a phone. **[U]**

## 6. Synthesis

### Process
1. One-sentence idea, no category words: e.g. "two (or more) people, one destination they chose together". Decide the single noun that carries it.
2. Metaphor list (below), then sketch 3 silhouettes each in black on white, 1 shape + at most 1 accent, at 64 px first.
3. Cut: remove details until only the idea remains. No strokes thinner than ~1/32 of the canvas.
4. Check against the rejected list and category clichés (map pin, heart, route, sparkle, bookmark, ب).
5. Put in a 66% safe area on a square; export mono version; preview via maskable.app and a grayscale/tinted mock.
6. Compare on a faux home screen beside Neshan/Balad/Snapp/Divar, a notes app, a dating app; it should look like none of them.
7. Then colour.

### Checklist
- [ ] One idea, nameable in five words
- [ ] Single filled silhouette; readable at 29 px and in grayscale
- [ ] No text, no thin lines, no baked shadows/mask
- [ ] Inside 66 dp / 80% circle safe zone; centred
- [ ] Works as mono tinted icon and on dark
- [ ] Not a pin, heart, route, bookmark, sparkle, or ب
- [ ] Reads sensibly in RTL; no accidental letters/symbols
- [ ] Distinct from neighbours on a home screen
- [ ] Cultural check: nothing that reads as religious/political/romantic by accident

### Metaphor directions (all avoid rejected concepts)

| # | Direction | Why it could be meaningful | Risk |
|---|---|---|---|
| 1 | Open door / arched gate (Persian arch, taq) with a lit gap | "Let's go": the threshold before a trip; arch is culturally rooted | Can read as a generic home/door or a mosque niche |
| 2 | Two overlapping circles forming a shared lens that is the destination | Venn "overlap = what we both want"; pure geometry, scales well | Very generic (Venn/Mastercard-like) unless given a twist |
| 3 | Shared lantern / camp tent glowing | Gathering at a destination; warm, group-friendly (not only couples) | Tent suggests camping app; lantern can read as ramadan/seasonal |
| 4 | Two cups on a table (tea/chai, estekan) | Very Iranian: going out together starts with tea; non-romantic friendly | Reads as cafe/restaurant finder |
| 5 | Suitcase/bag with a second handle or two handles | "Pack together"; clear travel idea | Generic travel app; luggage cliche |
| 6 | Window with a view (arched window, sun/hill inside) | The place you want to see, framed; figure-ground friendly | Reads as weather/photos/real-estate |
| 7 | Two birds / one flying together (migration, simorgh-like) | Going together, freedom, Persian poetic tradition (birds) | Birds = Twitter-like/social; flight can imply airline |
| 8 | Stairs/steps with two steps offset (two feet or two blocks climbing) | Progress, shared next step, simple blocks | Looks like a graph or growth app |
| 9 | Key (or two keys / one key with two bows) | Unlocking a place together | Real-estate or security connotation |
| 10 | Ticket/stub with notch shaped as a door or half-circles joining | Wishlist of experiences, "admit two" | Event-ticketing look; thin perforation details lost when small |
| 11 | Two figures as simple shapes (circle+arch) walking beside a hill/sun | Literal togetherness, kind to friends and couples | Easily becomes clip-art or a family/contacts icon |
| 12 | Shared star/compass of eight points (Persian star motif) with two halves coloured differently | Shared direction, Islamic-geometric roots, strong silhouette | Compass = map app; star = rating/favourite; sparkle cousin of the rejected one |

Recommendation for next step: prototype 1, 4, 6 and 11 as 64 px silhouettes first; they have the strongest "together" plus local resonance without map or dating signals. This is a judgement, not a sourced claim.
