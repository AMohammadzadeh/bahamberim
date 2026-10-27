# 01: App skeleton and look

**What to build:** An empty but real web app that opens on a phone-sized screen in Persian, right to left, with the Vazirmatn font and the warm look from the Figma file (cream background, coral accent, soft rounded cards). A home shell shows the "list / map" switch at the bottom with no data behind it. The font lives in one setting so it can be changed later. Include a way to run the app locally and a first automated test running, so every later ticket has a place to add tests.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The app opens in a phone-sized browser window, in Persian, right to left
- [x] Colors, corner radius, shadow and font match the "A · Warm & social" direction in the Figma file
- [x] The font is defined in one place; changing it there changes it everywhere
- [x] The home shell shows the list/map switch (no data yet)
- [x] One automated test runs and passes with a single command
- [x] A short note says how to start the app locally

## Outcome

Built. Next.js 16 with classic (non-Cache-Components) rendering, Vazirmatn served locally and defined in `src/app/fonts.ts`, design tokens in `src/app/globals.css`. Unit tests (`npm test`), end-to-end tests (`npm run test:e2e`) and a README exist.
