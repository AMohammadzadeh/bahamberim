# BahamBerim colour palette research

Date: 2026-10-27. Read-only web research. Status tags: **[sourced]** = fetched from the cited page in this session; **[search-snippet]** = only seen in a search result summary; **[observation]** = my cultural/design judgement, not sourced; **[unverified]** = from memory or secondary page.

## 1. Colour-system craft

**Contrast numbers (WCAG 2.2 AA)** [sourced]
- Normal text needs 4.5:1; large text (18pt, or 14pt bold, about 24px / 18.5px) needs 3:1; ratios are not rounded (4.499 fails). Logotype text is exempt, brand guidelines are not. https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- UI components (control boundaries needed to identify a control, state indicators such as selected/focus) and graphical objects needed to understand content need 3:1 against adjacent colours. Inactive components exempt. https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
- Colour must not be the only way to convey information (SC 1.4.1, level A); add text, icon or shape. https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html

**APCA** [search-snippet, weak]
- WCAG 3.0 is still a Working Draft (March 2026 draft exists) and W3C says requirements will be added, combined and removed, so the final contrast method may change. https://www.w3.org/TR/2026/WD-wcag-3.0-20260303/ and https://www.w3.org/WAI/WCAG3
- I could not fetch the APCA site (myndex.com timed out), so I cannot cite APCA's own Lc guidance from a primary source. Radix does publish APCA targets for its scale (below). Practical stance: meet WCAG 2.2 AA (the testable legal-ish standard), use APCA only as a second opinion.

**Tonal scales**
- Radix 12-step scale roles [sourced]: 1-2 app/subtle backgrounds; 3-5 component backgrounds (normal/hover/pressed); 6-8 borders (subtle/interactive/strong, focus rings); 9-10 solid fills (9 is the purest, most chroma; most scales take white text on it, but Sky/Mint/Lime/Yellow/Amber take dark text); 11 low-contrast text; 12 high-contrast text. Steps 11 and 12 are guaranteed Lc 60 and Lc 90 APCA on a step 2 background of the same scale. https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale
- Tailwind [sourced]: 11 steps 50-950, values defined in OKLCH; neutral families differ only in chroma/hue, e.g. `stone` is "warm, slightly yellow-brown" (oklch 55.3% 0.013 58), `neutral` has zero chroma. https://tailwindcss.com/docs/colors
- Material 3 HCT [partly sourced]: README says HCT (hue, chroma, tone) is built on CAM16 and L*, accounting for viewing conditions; a tonal palette varies only in tone; a "core palette" is the set of tonal palettes behind a scheme. https://github.com/material-foundation/material-color-utilities . The M3 pages (m3.material.io color system, "science of color design" blog) returned only titles to my fetcher, so I could not confirm the commonly quoted "tone difference 40 = 3:1, 50 = 4.5:1" rule from the primary page. Treat it as [unverified] until checked.

**Rule-of-thumb structure (60-30-10)** [observation]: I found no primary source for 60-30-10; it is a designer heuristic. Useful reading for UI: ~60% neutral surfaces, ~30% secondary (chips, tinted panels, illustration), ~10% accent (primary button, active tab, pins). Semantic roles to define as tokens: surface, surface-raised, border, text, text-muted, accent, on-accent, accent-soft, success, warning, danger, info, focus-ring, pin-fill, pin-outline.

**Colour-blind safety**
- About 8% of Caucasian, 5% Asian, 4% African males have red-green colour blindness [sourced, Okabe & Ito page]. https://jfly.uni-koeln.de/color/ . Another source: ~1 in 12 men and 1 in 200 women, red/green forms most common [sourced]. https://www.colourblindawareness.org/colour-blindness/
- Okabe-Ito guidance [sourced]: use vermilion for red (stays recognisable to protanopes); avoid colours between yellow and green; alternate warm and cool; if two colours are both warm or both cool, separate them by brightness/saturation; avoid dark red text on dark backgrounds; add shape/line style/position, not colour alone. https://jfly.uni-koeln.de/color/
- Method [observation]: check accent vs success/danger pairs in a CVD simulator and in greyscale; coral and green-ish "success" are the risky pair, so give statuses an icon.

**Dark mode** [observation, no primary source fetched; Apple HIG page failed to load]: do not invert. Re-pick accent lightness (a coral that is 3.3:1 on cream may pass on a dark brown surface but needs a different on-accent colour), lift surfaces by lightness steps not shadows, keep the warm tint in the neutrals (warm dark brown, not pure grey), and re-test every pair. Radix publishes separate dark scales for this reason. If dark mode is out of scope for v1, still define tokens so it can be added.

## 2. Evidence quality on colour psychology

- Labrecque & Milne, "Exciting red and competent blue", J. Acad. Mark. Sci., doi 10.1007/s11747-010-0245-y [search-snippet]: four studies; hue maps onto brand-personality dimensions, saturation and value amplify them, colour can shift perceived personality and purchase intent. Supported: colour influences *perceived brand personality* in that paper's samples (US consumer samples, fictitious/logo stimuli). Not shown: that a colour causes sales. https://colab.ws/articles/10.1007/s11747-010-0245-y
- Mehta & Zhu, Science 2009;323:1226 [search-snippet]: red boosted detail-oriented task performance, blue creative performance. Replication attempts (Appalachian State conference posters, not peer reviewed) cast doubt. https://pubmed.ncbi.nlm.nih.gov/19197022/ and https://www.appstate.edu/~steelekm/documents/Psychonomic2010Poster_Steele.pdf
- Elliot et al. 2007 red-impairs-performance: large reported effects (d -0.51 to -1.14), repeated non-replications in posters, and a 2020 Psychonomic Bulletin & Review critique doubts a robust colour-priming effect in achievement settings. https://link.springer.com/article/10.3758/s13423-020-01772-1 and https://pmc.ncbi.nlm.nih.gov/articles/PMC7704521/
- Honest summary [observation grounded in the above]: weak support for "blue is calm, red converts" style claims; moderate support that colour shifts perceived brand personality and that associations are learned and context dependent. Do not choose the palette because of "red stimulates appetite". Choose it for differentiation, legibility, and fit with the product's story (tea, warmth, togetherness), and test with users.

## 3. Iranian / Persian visual culture

Sourced items are thin; most of this section is observation.
- Colour carried symbolic meaning in Persian religion, poetry and daily life, and its role in art is under-studied (Encyclopaedia Iranica, "Color") [search-snippet; page returned 403 to my fetcher]. https://iranicaonline.org/articles/color-pers-rang
- Seven-colour (haft rang) tiles: turquoise, night-blue, black, green, red, ochre, white [search-snippet, secondary book listing]; pieces often used fewer colours, e.g. white calligraphy on cobalt. https://www.worldhistory.org/Persian_Seven-Colored_Tiles/
- Lapis was almost the only blue in Persian manuscript painting [search-snippet]. Turquoise/firouzeh etymology ("victory") comes from a commercial site: [unverified].
- Iranian colour-association studies exist but are small: an Isfahan University of Technology thesis used 17 men and 17 women students (later 15+15); a Design Society paper reports 80% of Iranian participants related warm colours, especially deep scarlet red, to happiness [search-snippet; small student samples, my PDF fetch failed]. https://thesis.iut.ac.ir/node/42947 and https://www.designsociety.org/download-publication/28976/emotional_design_study_of_the_colour_preferences_of_iranian_users
- Flag: green, white, red are the national flag colours (tricolour in the 1906 Constitution, current design 1980); red is read as courage/martyrdom/love [search-snippet]. https://www.nationalgeographic.com/history/article/iran-flag-symbolism-history-meaning-controversy

Cultural observations (not sourced, validate with Iranian designers/users):
- Strong positive associations: firouzeh turquoise (tiles, domes, rings), deep lapis/cobalt, saffron gold, pomegranate red-crimson (Yalda, ash-e anar), rug madder reds and indigo, tea amber (the app icon already uses it), pistachio/herb green (sabzi), rose pink.
- Caution: a green + white + red layout reads as the flag/state; green with black or heavy black/dark-green banners reads as religious/Muharram mourning context; pure black + red can read as mourning or political. Avoid using the three flag colours as equal-weight blocks. A coral/turquoise/cream scheme does not trigger either reading. Using green only as a small semantic "success" colour is fine.
- White is also bridal/neutral; yellow-gold can read "luxury/cheap shop" depending on shade, so prefer saffron-amber over lemon.

## 4. What apps use

Hexes from page markup (`theme-color`, logo SVG fill, mask-icon) fetched with curl; they are often just the page background, not the brand colour. Marked accordingly.

| App | Primary colour | Confidence |
|---|---|---|
| Divar | dark red, `#A62626` logo fill; `#c32e2e` mask-icon | [sourced] from divar.ir markup |
| Digikala | red `#ef394e` found in page markup; logo red + grey; theme-color white | [sourced] markup, approx. brand |
| Alibaba.ir | yellow-orange `#FDB913` to `#F7941F` logo gradient; mask-icon `#FDB713`; black wordmark | [sourced] |
| Balad | purple/violet `#7868F6` (theme-color) | [sourced] markup, approx. brand |
| Cafe Bazaar | olive-lime green `#8da83b` (msapplication tile); theme-color near white | [sourced] markup, approx. |
| Snapp | green | [unverified]; snapp.ir redirect-looped, app.snapp.taxi theme-color is white only |
| Tapsi | orange/amber | [unverified]; no markup colour obtained |
| Neshan | blue/teal map brand | [unverified]; neshan.org gave no colour data |
| Airbnb | coral-pink `#FF5A5F` (mask-icon colour in markup; the brand has since moved to "Rausch" pink-red) | [sourced] markup, approx. |
| Pinterest | red (theme-color white) | [unverified] hex |
| Google Maps saved lists, Wanderlog, Beli, Mapstr | not obtained | could not confirm |

Differentiation reading [observation]: Iranian consumer space is crowded with strong red (Digikala, Divar), orange/yellow (Alibaba, Tapsi), green (Snapp, Cafe Bazaar) and purple (Balad). Your current coral sits between Digikala red and Airbnb pink; it is not distinctive in either market. Unoccupied (as far as the above shows): a turquoise/teal-led palette, deep indigo, or saffron-with-turquoise. The maps themselves are teal/blue-labelled, so a teal brand would fight the map; see section 5.

## 5. Map pins and UI vs a light beige map

Sourced general guidance (search snippets):
- Google Maps Platform style checklist: enough contrast between fill and stroke, test at multiple zoom levels, avoid colour pairs problematic for colour-blind users. https://developers.google.cn/maps/documentation/ios-sdk/cloud-customization/design-resources-leg?hl=en
- Massachusetts static-map checklist: outline vs basemap at least 3:1 over the darkest basemap colour. https://www.mass.gov/doc/static-digital-map-accessibility-checklist/download
- Esri: muted basemap helps dense symbols; halos help labels but can clutter. https://www.esri.com/arcgis-blog/products/product/mapping/accessibility-essentials-for-gis-and-mapping
- WCAG 1.4.11 above gives the 3:1 requirement for graphics needed to understand content.

Measured by me (WCAG formula, script run locally):
- Current coral `#e8553d` on cream `#fff4e8`: 3.34:1; on a beige map-like `#ede4d3`: 2.87:1 (fails 3:1 for a bare pin); white on coral: 3.62:1 (fails 4.5 for small button text, OK only for large/bold 18.5px+).
- Darker coral `#c4432d`: 4.62:1 on cream, white on it 5.01:1. Amber `#a8341a` on cream: 6.1:1. Dark ink `#2b1b14` on cream: 15.25:1. Teal `#1f7a78` on cream: 4.71:1.

Implications [observation]: a bare coral pin on beige is below 3:1, so pins need a white or cream 2px outline plus a dark-ish fill or a drop shadow (outline contrast, not fill alone). Pick a pin fill around `#c4432d` to `#b63a26` for 3:1+ against the map, with a white glyph. Keep teal for map labels only; do not use teal for UI chips next to it. Distinguish pin states by shape or glyph (visited ring/check, saved dot), not hue only. Test on the actual Neshan tiles, not mockups.

## Implications for BahamBerim (max 10)

1. The accent is the weak point: `#e8553d` gives 3.34:1 on cream and 3.62:1 with white text, so it fails AA for small button text. Split it: a dark "solid" coral (about `#c4432d`, 5.0:1 with white) for buttons/text/pins and the brighter coral only for large fills or illustration.
2. Build tokens as a 12-step Radix-style scale per hue (background, tinted component, border, solid, text) rather than ad-hoc hexes; steps 11/12 give accessible text by construction.
3. Keep neutrals warm-tinted (Tailwind `stone`-like hue about 58 in OKLCH) instead of pure grey; cream background plus white cards already follows this.
4. Differentiate from Iranian apps: avoid pure red (Digikala/Divar), orange-yellow (Alibaba/Tapsi), green (Snapp/Cafe Bazaar), violet (Balad). Candidate: warm coral/saffron lead with a deep indigo or deep teal-green secondary, or a tea-amber lead with turquoise as a small accent.
5. Draw on Persian craft colours (firouzeh, saffron, pomegranate, indigo, tea amber) as accents and illustration; they are culturally warm without being political [observation].
6. Avoid green + white + red as equal blocks and green + black themes; use green only as a small semantic success colour.
7. Do not justify choices with colour psychology folklore; the red/blue performance effects are contested. Justify by differentiation and legibility.
8. Pins: dark-coral fill, 2px cream/white outline, shape/glyph for state; verify 3:1 on the real Neshan light style at several zoom levels; keep brand teal away from map-label teal.
9. Add non-colour cues to every state (icons on chips, check on visited) given about 4-8% red-green CVD in males; run a CVD simulator pass.
10. Define semantic tokens now (including on-accent, focus-ring, pin-outline) so a dark mode with a warm dark-brown surface can be added without redoing components.

## Could not confirm

- Official hex for Snapp, Tapsi, Neshan, Google Maps lists, Wanderlog, Beli, Mapstr, Pinterest, and whether the hexes above are official brand values (they come from page markup). None of the brands' official press/brand pages were reached.
- APCA primary documentation (site timed out), WCAG 3 contrast status beyond "still a working draft".
- Material 3 tonal-palette pages and the tone-difference-to-contrast rule (fetcher returned titles only); Apple HIG colour page (title only).
- Encyclopaedia Iranica "Color" article text (403) and the Iranian colour-preference papers' full text (PDF unparsed); the saffron and pomegranate symbolism claims have no source here.
- Labrecque & Milne full text (only abstract-level snippets); Mehta & Zhu replications are conference posters only.
- Any survey of how Iranian users actually read particular colour combinations (political/religious) beyond my own observation; validate with local designers.
- Neshan's actual light-style hex values for roads, land and labels (needs sampling from tiles).
