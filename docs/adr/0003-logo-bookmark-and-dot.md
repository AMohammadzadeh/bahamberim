# Logo: a bookmark pointing at a dot

The owner picked the logo on 6 November 2026 (issue #37): a bookmark whose notch points down at one dot, the spot a map pin would mark, drawn in mauve-1 on a full tomato-11 field. It replaces the provisional two-tea-glasses icon.

It was chosen against the value proposition, "BahamBerim helps Iranians keep the places they want to visit in one shared place, so good ideas don't get lost or forgotten": saving a place is bookmarking it, and the dot makes the bookmark read as a place marker without drawing a second object. The owner rejected marks about "two people", the letter ب (image models also cannot draw Persian letters correctly), black or mauve-12 in the mark, and a light field. The owner asked for creativity with simplicity, citing Zoomit's mark as the bar.

The full tomato field is allowed although DESIGN.md keeps tomato off decoration: the accent rule governs screens inside the app, and the icon sits on a phone's home screen, outside them. Inside the app the mark is not shown on screens; it appears in the app icon, favicon, link preview (`public/og.png`) and the email header.

The geometry is code, not an image: `scripts/brand-mark.mjs` holds it, `scripts/build-icons.mjs` draws the icons and reads both colours from `src/app/radix-colors.css`, so the icon follows the tokens. Explorations (Higgsfield/Recraft rounds and hand-drawn variants) were not kept in the repo.

## Logotype

The owner picked the logotype on 6 November 2026 (issue #166): the name «با هم بریم» set in Lalezar (Borna Izadpanah, SIL Open Font License), with the space between «با» and «هم» narrower than the one before «بریم», so «با هم» still reads as one phrase. It sits to the left of the mark's tile (the mark starts the right-to-left line), tomato-11 on light backgrounds and mauve-1 on the tomato field. The name is spelled with a space everywhere since the same day (issue #167).

The fonts were tested against what the name has to do: read correctly at 20 px, look drawn by the same hand as the bookmark (heavy, even stroke, no calligraphic thick-thin), feel friendly, differ from the app's text font (Vazirmatn) so the name does not read as a heading, and carry a licence that allows outlining. Reem Kufi and Rakkas drew the «ی» of «بریم» in its Arabic shape; Mirza, El Messiri and Noto Nastaliq have calligraphic contrast; Changa, Readex Pro and Baloo Bhaijaan 2 add nothing over Vazirmatn; Lemonada and Alexandria were too wide. Kufam was the closest geometric match and Lalezar the owner's choice; Lalezar is common on Iranian menus and posters, which the owner accepted.

`scripts/build-logotype.mjs` shapes the name with HarfBuzz from the font file in `scripts/fonts/` (licence beside it) and writes it as outlines to `public/brand/`: the name alone and the lockup, each in both colourways, as SVG with a 1200 px PNG.
